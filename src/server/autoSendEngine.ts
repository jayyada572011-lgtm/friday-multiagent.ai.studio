import fs from 'fs';
import path from 'path';
import { isSafeExternalHttpUrl } from './security.ts';

export interface ServerScheduledRecipient {
  name: string;
  target: string;
}

export interface ServerScheduledMessageJob {
  id: string;
  date: string; // YYYY-MM-DD
  dateLabel: string; // e.g. '12 Dec'
  time: string; // HH:MM (24h)
  scheduledAtMs: number; // Exact UTC epoch ms
  scheduledAtIso: string; // Exact UTC ISO string
  timezoneOffsetMinutes: number;
  timezoneLabel: string;
  title: string;
  category: 'Auto-Message';
  completed: boolean;
  notes: string;
  isAutoMessage: true;
  recipientName: string;
  recipientTarget: string;
  recipients: ServerScheduledRecipient[];
  channel: 'WHATSAPP' | 'SMS' | 'EMAIL';
  occasionTopic: string;
  generatedMessage: string;
  autoSendEnabled: boolean;
  deliveryStatus: 'scheduled' | 'sending' | 'sent' | 'ready_to_send' | 'failed';
  sentAt?: string;
  sentAtIso?: string;
  deliveryMethod?:
    | 'whatsapp_cloud_api'
    | 'twilio_whatsapp'
    | 'twilio_sms'
    | 'resend_email'
    | 'webhook_relay'
    | 'gmail_oauth'
    | 'device_automation'
    | 'server_background_engine'
    | 'manual_handoff';
  deliveryNote?: string;
  dispatchedByServer?: boolean;
  attempts: number;
  mediaMimeType?: 'image/png' | 'image/jpeg' | 'image/webp' | 'image/svg+xml';
  mediaTitle?: string;
  mediaUrl?: string;
  hasMedia?: boolean;
  createdAtIso: string;
  updatedAtIso: string;
}

export interface AutoSendCarrierStatus {
  whatsappCloudApi: boolean;
  twilioWhatsapp: boolean;
  twilioSms: boolean;
  resendEmail: boolean;
  webhookRelay: boolean;
  hasExternalCarrier: boolean;
}

export interface AutoSendEngineSnapshot {
  running: boolean;
  serverNowMs: number;
  serverNowIso: string;
  pollIntervalSeconds: number;
  lastTickIso: string | null;
  armedCount: number;
  readyCount: number;
  sentCount: number;
  failedCount: number;
  carriers: AutoSendCarrierStatus;
  jobs: ServerScheduledMessageJob[];
}

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const SAFE_JOB_ID_REGEX = /^[a-zA-Z0-9_-]{3,80}$/;

export function formatIsoDateLabel(isoDate: string): string {
  const parts = (isoDate || '').split('-');
  if (parts.length === 3) {
    const m = parseInt(parts[1], 10);
    const d = parseInt(parts[2], 10);
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return `${d} ${MONTHS_SHORT[m - 1]}`;
    }
  }
  return isoDate || 'Today';
}

export function parseServerTimeTo24Hour(rawTime: string): { hour: number; minute: number; normalized: string } {
  const cleaned = String(rawTime || '09:00').trim();
  const match = cleaned.match(/^(\d{1,2})(?::(\d{1,2}))?\s*(am|pm)?$/i);
  if (!match) {
    return { hour: 9, minute: 0, normalized: '09:00' };
  }
  let hour = parseInt(match[1], 10);
  const minute = Math.min(59, Math.max(0, parseInt(match[2] || '0', 10)));
  const meridiem = (match[3] || '').toLowerCase();
  if (meridiem === 'pm' && hour < 12) hour += 12;
  if (meridiem === 'am' && hour === 12) hour = 0;
  hour = Math.min(23, Math.max(0, hour));
  return {
    hour,
    minute,
    normalized: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`,
  };
}

export function computeServerScheduledAtUtc(
  isoDate: string,
  timeStr: string,
  timezoneOffsetMinutes?: number
): { scheduledAtMs: number; scheduledAtIso: string; normalizedTime: string; resolvedOffset: number } {
  const resolvedOffset =
    typeof timezoneOffsetMinutes === 'number' &&
    Number.isFinite(timezoneOffsetMinutes) &&
    timezoneOffsetMinutes >= -840 &&
    timezoneOffsetMinutes <= 840
      ? timezoneOffsetMinutes
      : new Date().getTimezoneOffset();
  const { hour, minute, normalized } = parseServerTimeTo24Hour(timeStr);
  const parts = String(isoDate || '').split('-').map((p) => parseInt(p, 10));
  if (parts.length === 3 && parts.every((n) => Number.isFinite(n))) {
    const [year, month, day] = parts;
    const utcMs = Date.UTC(year, month - 1, day, hour, minute, 0, 0) + resolvedOffset * 60 * 1000;
    return {
      scheduledAtMs: utcMs,
      scheduledAtIso: new Date(utcMs).toISOString(),
      normalizedTime: normalized,
      resolvedOffset,
    };
  }
  const fallbackMs = Date.now() + 60 * 1000;
  return {
    scheduledAtMs: fallbackMs,
    scheduledAtIso: new Date(fallbackMs).toISOString(),
    normalizedTime: normalized,
    resolvedOffset,
  };
}

function formatLocalTimeFromOffset(utcMs: number, timezoneOffsetMinutes: number): string {
  // Shift UTC ms to user's wall clock and format HH:MM AM/PM
  const wallMs = utcMs - timezoneOffsetMinutes * 60 * 1000;
  const d = new Date(wallMs);
  const h24 = d.getUTCHours();
  const m = d.getUTCMinutes();
  const suffix = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${suffix}`;
}

function isSafeExternalWebhookUrl(rawUrl: string): boolean {
  return isSafeExternalHttpUrl(rawUrl, true);
}

export const SENT_JOB_RETENTION_MS = 2 * 60 * 60 * 1000; // 2 hours after successful send

export class BackgroundAutoSendEngine {
  private readonly dataDir: string;
  private readonly mediaDir: string;
  private readonly storePath: string;
  private jobs: ServerScheduledMessageJob[] = [];
  private readonly inFlightIds = new Set<string>();
  private readonly deletedIds = new Set<string>();
  private timer: NodeJS.Timeout | null = null;
  private exactTimer: NodeJS.Timeout | null = null;
  private lastTickIso: string | null = null;
  private readonly pollIntervalMs = 1000;
  private sqlAdapter: {
    onUpsert?: (job: ServerScheduledMessageJob, mediaBase64?: string | null) => void;
    onDelete?: (id: string) => void;
    onLoadMedia?: (
      jobId: string
    ) => Promise<{ base64: string; mimeType: string; dataUrl: string; ext: string } | null>;
    onGenerateMessage?: (job: ServerScheduledMessageJob) => Promise<string | null>;
    skipDiskWrites?: boolean;
  } | null = null;

  constructor(rootDir: string) {
    // Fixed, confined server-side storage directory (never derived from user input)
    this.dataDir = path.resolve(rootDir, '.friday-data');
    this.mediaDir = path.resolve(this.dataDir, 'media');
    const resolvedStore = path.resolve(this.dataDir, 'scheduled-auto-messages.json');
    if (!resolvedStore.startsWith(this.dataDir + path.sep)) {
      throw new Error('Invalid auto-send store path');
    }
    this.storePath = resolvedStore;
    const hasSqlEnv = Boolean(
      process.env['SQL_HOST'] &&
        process.env['SQL_USER'] &&
        process.env['SQL_PASSWORD'] &&
        process.env['SQL_DB_NAME']
    );
    if (!hasSqlEnv) {
      this.loadFromDisk();
    }
  }

  public setSqlAdapter(adapter: {
    onUpsert?: (job: ServerScheduledMessageJob, mediaBase64?: string | null) => void;
    onDelete?: (id: string) => void;
    onLoadMedia?: (
      jobId: string
    ) => Promise<{ base64: string; mimeType: string; dataUrl: string; ext: string } | null>;
    onGenerateMessage?: (job: ServerScheduledMessageJob) => Promise<string | null>;
    skipDiskWrites?: boolean;
  }): void {
    this.sqlAdapter = adapter;
  }

  public hydrateJobsFromSql(rows: ServerScheduledMessageJob[]): void {
    if (!Array.isArray(rows) || rows.length === 0) return;
    const byId = new Map(this.jobs.map((j) => [j.id, j]));
    for (const row of rows) {
      if (row && row.id && !this.deletedIds.has(row.id)) byId.set(row.id, row);
    }
    this.jobs = Array.from(byId.values());
    this.pruneExpiredSentJobs(Date.now());
    this.scheduleNextExactWakeup();
  }

  public clearDeletedId(id: string): void {
    if (id) this.deletedIds.delete(id);
  }

  private sanitizeServerSvg(rawSvg: string): string | null {
    const trimmed = String(rawSvg || '').trim();
    if (!/<svg[\s>]/i.test(trimmed) || !/<\/svg>/i.test(trimmed)) return null;
    // Strip active content and external vectors before persisting or serving SVG card images
    let safe = trimmed
      .replace(/<\?xml[\s\S]*?\?>/gi, '')
      .replace(/<!DOCTYPE[\s\S]*?>/gi, '')
      .replace(/<script\b[\s\S]*?<\/script>/gi, '')
      .replace(/<foreignObject\b[\s\S]*?<\/foreignObject>/gi, '')
      .replace(/<iframe\b[\s\S]*?<\/iframe>/gi, '')
      .replace(/<object\b[\s\S]*?<\/object>/gi, '')
      .replace(/<embed\b[^>]*>/gi, '')
      .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
      .replace(/(?:href|xlink:href)\s*=\s*(?:"\s*(?:javascript|vbscript|data\s*:\s*text\/html)[^"]*"|'\s*(?:javascript|vbscript|data\s*:\s*text\/html)[^']*')/gi, '');
    if (!/<svg[\s>]/i.test(safe) || !/<\/svg>/i.test(safe)) return null;
    if (!/xmlns\s*=\s*["']http:\/\/www\.w3\.org\/2000\/svg["']/i.test(safe.slice(0, 320))) {
      safe = safe.replace(/<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"');
    }
    return safe;
  }

  private saveMediaFile(
    jobId: string,
    dataUrl: string
  ): { mimeType: 'image/png' | 'image/jpeg' | 'image/webp' | 'image/svg+xml'; base64: string } | null {
    if (!SAFE_JOB_ID_REGEX.test(jobId)) return null;
    const compact = String(dataUrl || '').trim().replace(/\s+/g, '');
    const match = compact.match(/^data:(image\/(?:png|jpeg|webp|svg\+xml));base64,([A-Za-z0-9+/=]+)$/i);
    if (!match) return null;
    const mimeType = match[1].toLowerCase() as
      | 'image/png'
      | 'image/jpeg'
      | 'image/webp'
      | 'image/svg+xml';
    const ext =
      mimeType === 'image/jpeg'
        ? 'jpg'
        : mimeType === 'image/webp'
        ? 'webp'
        : mimeType === 'image/svg+xml'
        ? 'svg'
        : 'png';
    let buf = Buffer.from(match[2], 'base64');
    if (buf.length === 0 || buf.length > 4_500_000) return null;

    if (mimeType === 'image/svg+xml') {
      const sanitizedSvg = this.sanitizeServerSvg(buf.toString('utf-8'));
      if (!sanitizedSvg) return null;
      buf = Buffer.from(sanitizedSvg, 'utf-8');
      if (buf.length === 0 || buf.length > 4_500_000) return null;
    }

    const base64 = buf.toString('base64');
    if (this.sqlAdapter?.skipDiskWrites) {
      return { mimeType, base64 };
    }

    try {
      if (!fs.existsSync(this.mediaDir)) {
        fs.mkdirSync(this.mediaDir, { recursive: true });
      }
      const target = path.resolve(this.mediaDir, `${jobId}.${ext}`);
      if (!target.startsWith(this.mediaDir + path.sep)) return null;
      fs.writeFileSync(target, buf);
      // Remove any stale sibling extension (e.g. .svg replaced by upgraded .png)
      for (const otherExt of ['png', 'jpg', 'webp', 'svg']) {
        if (otherExt === ext) continue;
        const stalePath = path.resolve(this.mediaDir, `${jobId}.${otherExt}`);
        if (stalePath.startsWith(this.mediaDir + path.sep) && fs.existsSync(stalePath)) {
          try {
            fs.unlinkSync(stalePath);
          } catch {}
        }
      }
      return { mimeType, base64 };
    } catch {
      return null;
    }
  }

  public getMediaFilePath(jobId: string): { filePath: string; mimeType: string } | null {
    const cleanId = String(jobId || '').replace(/\.(png|jpg|jpeg|webp|svg)$/i, '');
    if (!SAFE_JOB_ID_REGEX.test(cleanId)) return null;
    const candidates: Array<{ ext: string; mime: string }> = [
      { ext: 'png', mime: 'image/png' },
      { ext: 'jpg', mime: 'image/jpeg' },
      { ext: 'webp', mime: 'image/webp' },
      { ext: 'svg', mime: 'image/svg+xml' },
    ];
    for (const c of candidates) {
      const candidatePath = path.resolve(this.mediaDir, `${cleanId}.${c.ext}`);
      if (!candidatePath.startsWith(this.mediaDir + path.sep)) continue;
      if (fs.existsSync(candidatePath)) {
        return { filePath: candidatePath, mimeType: c.mime };
      }
    }
    return null;
  }

  private async readMediaPayloadAsync(
    jobId: string
  ): Promise<{ base64: string; mimeType: string; dataUrl: string; ext: string } | null> {
    if (this.sqlAdapter?.onLoadMedia) {
      try {
        const sqlPayload = await this.sqlAdapter.onLoadMedia(jobId);
        if (sqlPayload) return sqlPayload;
      } catch {}
    }
    return this.readMediaPayload(jobId);
  }

  private readMediaPayload(jobId: string): { base64: string; mimeType: string; dataUrl: string; ext: string } | null {
    const found = this.getMediaFilePath(jobId);
    if (!found) return null;
    try {
      const buf = fs.readFileSync(found.filePath);
      const base64 = buf.toString('base64');
      const ext = path.extname(found.filePath).replace(/^\./, '') || 'png';
      return {
        base64,
        mimeType: found.mimeType,
        ext,
        dataUrl: `data:${found.mimeType};base64,${base64}`,
      };
    } catch {
      return null;
    }
  }

  private deleteMediaFile(jobId: string): void {
    const cleanId = String(jobId || '').replace(/\.(png|jpg|jpeg|webp|svg)$/i, '');
    if (!SAFE_JOB_ID_REGEX.test(cleanId)) return;
    for (const ext of ['png', 'jpg', 'webp', 'svg']) {
      const candidatePath = path.resolve(this.mediaDir, `${cleanId}.${ext}`);
      if (candidatePath.startsWith(this.mediaDir + path.sep) && fs.existsSync(candidatePath)) {
        try {
          fs.unlinkSync(candidatePath);
        } catch {}
      }
    }
  }

  public getCarrierStatus(): AutoSendCarrierStatus {
    const whatsappCloudApi = Boolean(
      process.env.WHATSAPP_ACCESS_TOKEN?.trim() && process.env.WHATSAPP_PHONE_NUMBER_ID?.trim()
    );
    const twilioBase = Boolean(
      process.env.TWILIO_ACCOUNT_SID?.trim() && process.env.TWILIO_AUTH_TOKEN?.trim()
    );
    const twilioWhatsapp = twilioBase && Boolean(process.env.TWILIO_WHATSAPP_FROM?.trim());
    const twilioSms = twilioBase && Boolean(process.env.TWILIO_SMS_FROM?.trim());
    const resendEmail = Boolean(
      process.env.RESEND_API_KEY?.trim() && process.env.RESEND_FROM_EMAIL?.trim()
    );
    const webhookUrl = process.env.AUTO_SEND_WEBHOOK_URL?.trim() || '';
    const webhookRelay = Boolean(webhookUrl && isSafeExternalWebhookUrl(webhookUrl));

    return {
      whatsappCloudApi,
      twilioWhatsapp,
      twilioSms,
      resendEmail,
      webhookRelay,
      hasExternalCarrier:
        whatsappCloudApi || twilioWhatsapp || twilioSms || resendEmail || webhookRelay,
    };
  }

  private loadFromDisk(): void {
    try {
      if (!fs.existsSync(this.storePath)) {
        this.jobs = [];
        return;
      }
      const raw = fs.readFileSync(this.storePath, 'utf-8');
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const seenIds = new Set<string>();
        this.jobs = parsed
          .filter((item) => {
            if (!item || typeof item !== 'object' || typeof item.id !== 'string') return false;
            if (seenIds.has(item.id)) return false;
            seenIds.add(item.id);
            return true;
          })
          .map((item) => ({
            ...item,
            // Recover any job stuck in 'sending' from a sudden server restart
            deliveryStatus: item.deliveryStatus === 'sending' ? 'scheduled' : item.deliveryStatus || 'scheduled',
          }));
        this.pruneExpiredSentJobs();
      }
    } catch (err: any) {
      console.warn('[AutoSendEngine] Could not load persisted queue:', err?.message || err);
      this.jobs = [];
    }
  }

  public pruneExpiredSentJobs(nowMs: number = Date.now()): number {
    const kept: ServerScheduledMessageJob[] = [];
    let removedCount = 0;

    for (const job of this.jobs) {
      if (job.deliveryStatus === 'sent') {
        const parsedSentMs = job.sentAtIso
          ? Date.parse(job.sentAtIso)
          : job.updatedAtIso
          ? Date.parse(job.updatedAtIso)
          : NaN;
        if (Number.isFinite(parsedSentMs) && nowMs - parsedSentMs >= SENT_JOB_RETENTION_MS) {
          this.deleteMediaFile(job.id);
          this.sqlAdapter?.onDelete?.(job.id);
          removedCount += 1;
          continue;
        }
      }
      kept.push(job);
    }

    if (removedCount > 0) {
      this.jobs = kept;
      this.persistToDisk();
      console.log(
        `[Friday Auto-Send Engine] Auto-removed ${removedCount} sent job(s) older than 2 hours.`
      );
    }
    return removedCount;
  }

  private persistToDisk(): void {
    if (this.sqlAdapter?.skipDiskWrites) return;
    try {
      if (!fs.existsSync(this.dataDir)) {
        fs.mkdirSync(this.dataDir, { recursive: true });
      }
      const tmpPath = path.resolve(this.dataDir, `scheduled-auto-messages.${process.pid}.tmp`);
      if (!tmpPath.startsWith(this.dataDir + path.sep)) return;
      fs.writeFileSync(tmpPath, JSON.stringify(this.jobs, null, 2), 'utf-8');
      fs.renameSync(tmpPath, this.storePath);
    } catch (err: any) {
      console.warn('[AutoSendEngine] Failed to persist queue:', err?.message || err);
    }
  }

  private scheduleNextExactWakeup(): void {
    if (this.exactTimer) {
      clearTimeout(this.exactTimer);
      this.exactTimer = null;
    }
    const nowMs = Date.now();
    let earliestMs = Infinity;
    for (const job of this.jobs) {
      if (
        job.isAutoMessage &&
        job.autoSendEnabled &&
        !job.completed &&
        job.deliveryStatus === 'scheduled' &&
        typeof job.scheduledAtMs === 'number' &&
        Number.isFinite(job.scheduledAtMs) &&
        !this.inFlightIds.has(job.id)
      ) {
        if (job.scheduledAtMs < earliestMs) {
          earliestMs = job.scheduledAtMs;
        }
      }
    }
    if (!Number.isFinite(earliestMs)) return;
    // Cap timeout delay to Node's safe max (32-bit signed int) and wake up right at scheduledAtMs
    const delayMs = Math.min(2_147_483_647, Math.max(0, earliestMs - nowMs));
    this.exactTimer = setTimeout(() => {
      this.exactTimer = null;
      void this.tickDueJobs();
    }, delayMs);
    if (typeof this.exactTimer.unref === 'function') {
      this.exactTimer.unref();
    }
  }

  public stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    if (this.exactTimer) {
      clearTimeout(this.exactTimer);
      this.exactTimer = null;
    }
  }

  public start(): void {
    if (this.timer) return;
    console.log(
      `[Friday Auto-Send Engine] 24/7 Precision Scheduler started (${this.jobs.length} persisted jobs, exact-time wake-up + ${
        this.pollIntervalMs / 1000
      }s guard)`
    );
    // Run an immediate catch-up tick on startup so any job due while restarting sends right away
    void this.tickDueJobs();
    this.timer = setInterval(() => {
      void this.tickDueJobs();
    }, this.pollIntervalMs);
    if (typeof this.timer.unref === 'function') {
      // Keep server cleanly stoppable when shutting down
      this.timer.unref();
    }
    this.scheduleNextExactWakeup();
  }

  public getSnapshot(): AutoSendEngineSnapshot {
    const nowMs = Date.now();
    this.pruneExpiredSentJobs(nowMs);
    const sorted = [...this.jobs].sort((a, b) => {
      if (a.deliveryStatus === 'scheduled' && b.deliveryStatus !== 'scheduled') return -1;
      if (a.deliveryStatus !== 'scheduled' && b.deliveryStatus === 'scheduled') return 1;
      return (a.scheduledAtMs || 0) - (b.scheduledAtMs || 0);
    });
    return {
      running: Boolean(this.timer),
      serverNowMs: nowMs,
      serverNowIso: new Date(nowMs).toISOString(),
      pollIntervalSeconds: Math.round(this.pollIntervalMs / 1000),
      lastTickIso: this.lastTickIso,
      armedCount: sorted.filter((j) => j.autoSendEnabled && j.deliveryStatus === 'scheduled' && !j.completed).length,
      readyCount: sorted.filter((j) => j.deliveryStatus === 'ready_to_send' && !j.completed).length,
      sentCount: sorted.filter((j) => j.deliveryStatus === 'sent').length,
      failedCount: sorted.filter((j) => j.deliveryStatus === 'failed' && !j.completed).length,
      carriers: this.getCarrierStatus(),
      jobs: sorted,
    };
  }

  public upsertJob(input: any): ServerScheduledMessageJob {
    const nowIso = new Date().toISOString();
    const rawId = typeof input?.id === 'string' && SAFE_JOB_ID_REGEX.test(input.id.trim())
      ? input.id.trim()
      : `s-auto-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

    const existing = this.jobs.find((j) => j.id === rawId);

    const channel: 'WHATSAPP' | 'SMS' | 'EMAIL' =
      input?.channel === 'SMS' || input?.channel === 'EMAIL' ? input.channel : 'WHATSAPP';

    const isoDate =
      typeof input?.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input.date.trim())
        ? input.date.trim()
        : existing?.date || new Date().toISOString().slice(0, 10);

    const rawTime = typeof input?.time === 'string' && input.time.trim() ? input.time.trim() : existing?.time || '09:00';
    const tzOffset =
      typeof input?.timezoneOffsetMinutes === 'number' && Number.isFinite(input.timezoneOffsetMinutes)
        ? input.timezoneOffsetMinutes
        : existing?.timezoneOffsetMinutes ?? new Date().getTimezoneOffset();

    const computed = computeServerScheduledAtUtc(isoDate, rawTime, tzOffset);
    const scheduledAtMs =
      typeof input?.scheduledAtMs === 'number' && Number.isFinite(input.scheduledAtMs)
        ? input.scheduledAtMs
        : computed.scheduledAtMs;
    const scheduledAtIso = new Date(scheduledAtMs).toISOString();

    const recipients: ServerScheduledRecipient[] = [];
    if (Array.isArray(input?.recipients) && input.recipients.length > 0) {
      for (const r of input.recipients.slice(0, 50)) {
        if (r && typeof r.name === 'string' && typeof r.target === 'string' && r.target.trim()) {
          recipients.push({
            name: r.name.trim().slice(0, 80) || 'Recipient',
            target: r.target.trim().slice(0, 160),
          });
        }
      }
    }
    if (recipients.length === 0) {
      const fallbackName = String(input?.recipientName || existing?.recipientName || 'My Friend')
        .trim()
        .slice(0, 80);
      const fallbackTarget = String(input?.recipientTarget || existing?.recipientTarget || '+15550192831')
        .trim()
        .slice(0, 160);
      recipients.push({ name: fallbackName, target: fallbackTarget });
    }

    const primaryRecipient = recipients[0];
    const displayRecipientName =
      recipients.length > 1
        ? `${primaryRecipient.name} + ${recipients.length - 1} more`
        : primaryRecipient.name;
    const dateLabel =
      typeof input?.dateLabel === 'string' && input.dateLabel.trim()
        ? input.dateLabel.trim().slice(0, 40)
        : formatIsoDateLabel(isoDate);

    const generatedMessage = String(
      input?.generatedMessage ?? existing?.generatedMessage ?? ''
    )
      .trim()
      .slice(0, 4000);

    const occasionTopic = String(input?.occasionTopic ?? existing?.occasionTopic ?? 'Scheduled Message')
      .trim()
      .slice(0, 300);

    const title = String(
      input?.title ||
        existing?.title ||
        `Auto-Send Message → ${displayRecipientName} (${dateLabel})`
    )
      .trim()
      .slice(0, 160);

    const timezoneLabel = String(
      input?.timezoneLabel || existing?.timezoneLabel || `UTC${tzOffset <= 0 ? '+' : '-'}${String(Math.floor(Math.abs(tzOffset) / 60)).padStart(2, '0')}:${String(Math.abs(tzOffset) % 60).padStart(2, '0')}`
    )
      .trim()
      .slice(0, 60);

    const isVerifiedNoApiDelivery =
      input?.deliveryStatus === 'sent' &&
      (input?.deliveryMethod === 'gmail_oauth' || input?.deliveryMethod === 'device_automation');

    const deliveryStatus: ServerScheduledMessageJob['deliveryStatus'] =
      isVerifiedNoApiDelivery
        ? 'sent'
        : existing?.deliveryStatus === 'sent' && input?.deliveryStatus !== 'scheduled'
        ? 'sent'
        : input?.deliveryStatus === 'sent' && existing?.deliveryStatus === 'sent'
        ? 'sent'
        : input?.deliveryStatus === 'ready_to_send'
        ? 'ready_to_send'
        : input?.deliveryStatus === 'failed'
        ? 'failed'
        : 'scheduled';

    const job: ServerScheduledMessageJob = {
      id: rawId,
      date: isoDate,
      dateLabel,
      time: computed.normalizedTime,
      scheduledAtMs,
      scheduledAtIso,
      timezoneOffsetMinutes: computed.resolvedOffset,
      timezoneLabel,
      title,
      category: 'Auto-Message',
      completed: Boolean(input?.completed ?? existing?.completed ?? false),
      notes:
        String(
          input?.notes ||
            `24/7 Server Auto-Send armed via ${channel} for ${dateLabel} at ${computed.normalizedTime}`
        )
          .trim()
          .slice(0, 300),
      isAutoMessage: true,
      recipientName: displayRecipientName,
      recipientTarget: primaryRecipient.target,
      recipients,
      channel,
      occasionTopic,
      generatedMessage,
      autoSendEnabled:
        typeof input?.autoSendEnabled === 'boolean'
          ? input.autoSendEnabled
          : existing?.autoSendEnabled ?? true,
      deliveryStatus,
      sentAt:
        isVerifiedNoApiDelivery
          ? formatLocalTimeFromOffset(Date.now(), computed.resolvedOffset)
          : existing?.sentAt || (typeof input?.sentAt === 'string' ? input.sentAt : undefined),
      sentAtIso:
        isVerifiedNoApiDelivery
          ? nowIso
          : existing?.sentAtIso || (typeof input?.sentAtIso === 'string' ? input.sentAtIso : undefined),
      deliveryMethod: isVerifiedNoApiDelivery
        ? input.deliveryMethod
        : existing?.deliveryMethod || input?.deliveryMethod,
      deliveryNote: isVerifiedNoApiDelivery && typeof input?.deliveryNote === 'string' && input.deliveryNote.trim()
        ? input.deliveryNote.trim().slice(0, 300)
        : existing?.deliveryNote || input?.deliveryNote,
      dispatchedByServer: isVerifiedNoApiDelivery
        ? false
        : existing?.dispatchedByServer ?? input?.dispatchedByServer ?? false,
      attempts: existing?.attempts ?? 0,
      mediaMimeType: existing?.mediaMimeType,
      mediaTitle:
        typeof input?.mediaTitle === 'string' && input.mediaTitle.trim()
          ? input.mediaTitle.trim().slice(0, 120)
          : existing?.mediaTitle,
      mediaUrl:
        typeof input?.mediaUrl === 'string' && isSafeExternalWebhookUrl(input.mediaUrl.trim())
          ? input.mediaUrl.trim().slice(0, 600)
          : existing?.mediaUrl,
      hasMedia: Boolean(existing?.hasMedia),
      createdAtIso: existing?.createdAtIso || nowIso,
      updatedAtIso: nowIso,
    };

    const fallbackOrigin = String(input?.publicOrigin || process.env.APP_URL || '')
      .trim()
      .replace(/\/+$/, '');
    let savedMediaBase64: string | undefined;
    if (typeof input?.mediaDataUrl === 'string' && input.mediaDataUrl.startsWith('data:image/')) {
      const savedMedia = this.saveMediaFile(rawId, input.mediaDataUrl);
      if (savedMedia) {
        job.hasMedia = true;
        job.mediaMimeType = savedMedia.mimeType;
        savedMediaBase64 = savedMedia.base64;
      }
    }
    if (job.hasMedia && !job.mediaUrl && fallbackOrigin && isSafeExternalWebhookUrl(fallbackOrigin)) {
      job.mediaUrl = `${fallbackOrigin}/api/friday/media/${encodeURIComponent(rawId)}`;
    }

    const idx = this.jobs.findIndex((j) => j.id === rawId);
    if (idx >= 0) {
      this.jobs[idx] = job;
    } else {
      this.jobs.unshift(job);
    }

    // Keep queue bounded to most recent 200 scheduled jobs
    if (this.jobs.length > 200) {
      this.jobs = this.jobs.slice(0, 200);
    }
    this.persistToDisk();
    this.sqlAdapter?.onUpsert?.(job, savedMediaBase64);

    // If this newly armed job is already due right now (within 250ms), tick immediately; otherwise arm exact-time wake-up
    if (job.autoSendEnabled && job.deliveryStatus === 'scheduled' && job.scheduledAtMs <= Date.now() + 250) {
      void this.tickDueJobs();
    } else {
      this.scheduleNextExactWakeup();
    }

    return job;
  }

  public updateJob(id: string, patch: any): ServerScheduledMessageJob | null {
    if (!SAFE_JOB_ID_REGEX.test(id)) return null;
    const existing = this.jobs.find((j) => j.id === id);
    if (!existing) return null;

    return this.upsertJob({
      ...existing,
      ...patch,
      id: existing.id,
      // If user explicitly reschedules date/time on an already-sent/failed job, re-arm it
      deliveryStatus:
        patch?.deliveryStatus ||
        (patch?.date && patch.date !== existing.date) ||
        (patch?.time && patch.time !== existing.time)
          ? patch?.deliveryStatus || 'scheduled'
          : existing.deliveryStatus,
    });
  }

  public deleteJob(id: string): boolean {
    if (!SAFE_JOB_ID_REGEX.test(id)) return false;
    this.deletedIds.add(id);
    if (this.deletedIds.size > 500) {
      const oldest = this.deletedIds.values().next().value;
      if (oldest) this.deletedIds.delete(oldest);
    }
    const before = this.jobs.length;
    this.jobs = this.jobs.filter((j) => j.id !== id);
    this.deleteMediaFile(id);
    if (this.jobs.length !== before) {
      this.persistToDisk();
    }
    // Always propagate delete to Cloud SQL even if the job was not yet loaded into memory
    this.sqlAdapter?.onDelete?.(id);
    this.scheduleNextExactWakeup();
    return this.jobs.length !== before;
  }

  public syncClientItems(items: any[], publicOrigin?: string): ServerScheduledMessageJob[] {
    if (!Array.isArray(items)) return this.jobs;
    for (const item of items.slice(0, 100)) {
      if (!item || !item.isAutoMessage || typeof item.id !== 'string') continue;
      if (!SAFE_JOB_ID_REGEX.test(item.id)) continue;
      // Never resurrect a scheduled message that has already been deleted
      if (this.deletedIds.has(item.id)) continue;
      const exists = this.jobs.find((j) => j.id === item.id);
      if (!exists) {
        // Never trust a client-supplied fake 'sent' flag for brand-new server jobs
        this.upsertJob({
          ...item,
          deliveryStatus: item.deliveryStatus === 'sent' ? 'ready_to_send' : item.deliveryStatus,
          ...(publicOrigin ? { publicOrigin } : {}),
        });
      } else if (
        (!exists.hasMedia || exists.mediaMimeType === 'image/svg+xml') &&
        typeof item.mediaDataUrl === 'string' &&
        item.mediaDataUrl.startsWith('data:image/')
      ) {
        const isRasterUpgrade = /^data:image\/(png|jpeg|webp);base64,/i.test(item.mediaDataUrl);
        if (!exists.hasMedia || isRasterUpgrade) {
          this.upsertJob({
            ...exists,
            mediaDataUrl: item.mediaDataUrl,
            mediaTitle: item.mediaTitle || exists.mediaTitle,
            ...(publicOrigin ? { publicOrigin } : {}),
          });
        }
      }
    }
    return this.getSnapshot().jobs;
  }

  public getDueQueueItems(
    publicOrigin?: string,
    channelFilter?: 'WHATSAPP' | 'SMS' | 'EMAIL'
  ): Array<{
    id: string;
    title: string;
    channel: 'WHATSAPP' | 'SMS' | 'EMAIL';
    recipientName: string;
    recipientTarget: string;
    recipientDigits: string;
    recipients: ServerScheduledRecipient[];
    message: string;
    occasionTopic: string;
    scheduledAtIso: string;
    hasMedia: boolean;
    mediaUrl: string | null;
    mediaMimeType: string | null;
    mediaTitle: string | null;
    whatsappUrl: string | null;
    ackUrl: string;
  }> {
    const origin = String(publicOrigin || process.env.APP_URL || '').trim().replace(/\/+$/, '');
    return this.jobs
      .filter(
        (job) =>
          job.isAutoMessage &&
          job.autoSendEnabled &&
          !job.completed &&
          job.deliveryStatus === 'ready_to_send' &&
          (!channelFilter || job.channel === channelFilter)
      )
      .map((job) => {
        const digits = String(job.recipientTarget || '').replace(/[^0-9]/g, '');
        const encodedId = encodeURIComponent(job.id);
        const mediaUrl = job.hasMedia
          ? job.mediaUrl ||
            (origin ? `${origin}/api/friday/media/${encodedId}` : `/api/friday/media/${encodedId}`)
          : null;
        const ackUrl = origin
          ? `${origin}/api/friday/due-queue/${encodedId}/ack`
          : `/api/friday/due-queue/${encodedId}/ack`;
        const whatsappUrl =
          job.channel === 'WHATSAPP' && digits
            ? `https://wa.me/${digits}?text=${encodeURIComponent(job.generatedMessage || job.title)}`
            : null;
        return {
          id: job.id,
          title: job.title,
          channel: job.channel,
          recipientName: job.recipientName,
          recipientTarget: job.recipientTarget,
          recipientDigits: digits,
          recipients: job.recipients,
          message: job.generatedMessage,
          occasionTopic: job.occasionTopic,
          scheduledAtIso: job.scheduledAtIso,
          hasMedia: Boolean(job.hasMedia),
          mediaUrl,
          mediaMimeType: job.mediaMimeType || null,
          mediaTitle: job.mediaTitle || null,
          whatsappUrl,
          ackUrl,
        };
      });
  }

  public getDueQueueMeta(channelFilter?: 'WHATSAPP' | 'SMS' | 'EMAIL'): {
    nextDueAtIso: string | null;
    pollHintSeconds: number;
  } {
    const nowMs = Date.now();
    let earliestMs = Infinity;
    for (const job of this.jobs) {
      if (
        job.isAutoMessage &&
        job.autoSendEnabled &&
        !job.completed &&
        job.deliveryStatus === 'scheduled' &&
        (!channelFilter || job.channel === channelFilter) &&
        Number.isFinite(job.scheduledAtMs) &&
        job.scheduledAtMs < earliestMs
      ) {
        earliestMs = job.scheduledAtMs;
      }
    }
    const nextDueAtIso = Number.isFinite(earliestMs) ? new Date(earliestMs).toISOString() : null;
    const pollHintSeconds =
      Number.isFinite(earliestMs) && earliestMs - nowMs <= 120_000 ? 5 : 30;
    return { nextDueAtIso, pollHintSeconds };
  }

  public acknowledgeDueJob(
    id: string,
    method: 'gmail_oauth' | 'device_automation' = 'device_automation',
    note?: string
  ): ServerScheduledMessageJob | null {
    if (!SAFE_JOB_ID_REGEX.test(id)) return null;
    const existing = this.jobs.find((j) => j.id === id);
    if (!existing) return null;
    const defaultNote =
      method === 'gmail_oauth'
        ? `Sent via your connected Gmail account${existing.hasMedia ? ' (with card image)' : ''} — no cloud API used.`
        : `Sent via your device automation${existing.hasMedia ? ' (with card image)' : ''} — no cloud API used.`;
    return this.upsertJob({
      ...existing,
      deliveryStatus: 'sent',
      deliveryMethod: method,
      deliveryNote: (note || defaultNote).slice(0, 300),
      completed: false,
    });
  }

  public async sendJobNow(id: string, publicOrigin?: string): Promise<ServerScheduledMessageJob | null> {
    if (!SAFE_JOB_ID_REGEX.test(id)) return null;
    const job = this.jobs.find((j) => j.id === id);
    if (!job) return null;
    const origin = String(publicOrigin || process.env.APP_URL || '').trim().replace(/\/+$/, '');
    if (job.hasMedia && !job.mediaUrl && origin && isSafeExternalWebhookUrl(origin)) {
      job.mediaUrl = `${origin}/api/friday/media/${encodeURIComponent(job.id)}`;
    }
    return this.dispatchJob(job, 'manual_trigger');
  }

  public async tickDueJobs(): Promise<void> {
    const nowMs = Date.now();
    this.lastTickIso = new Date(nowMs).toISOString();
    this.pruneExpiredSentJobs(nowMs);

    const dueJobs = this.jobs.filter(
      (job) =>
        job.isAutoMessage &&
        job.autoSendEnabled &&
        !job.completed &&
        job.deliveryStatus === 'scheduled' &&
        typeof job.scheduledAtMs === 'number' &&
        nowMs >= job.scheduledAtMs &&
        !this.inFlightIds.has(job.id)
    );

    if (dueJobs.length > 0) {
      // Dispatch all due jobs in parallel so no job waits behind another job's network round-trip
      await Promise.allSettled(dueJobs.map((job) => this.dispatchJob(job, 'scheduled_timer')));
    }
    this.scheduleNextExactWakeup();
  }

  private async extractErrorDetail(res: Response): Promise<string> {
    try {
      const txt = await res.text();
      if (!txt) return `HTTP ${res.status}`;
      try {
        const parsed: any = JSON.parse(txt);
        const msg = parsed?.error?.message || parsed?.message || parsed?.error || txt;
        return String(msg).replace(/\s+/g, ' ').trim().slice(0, 180) || `HTTP ${res.status}`;
      } catch {
        return txt.replace(/\s+/g, ' ').trim().slice(0, 180) || `HTTP ${res.status}`;
      }
    } catch {
      return `HTTP ${res.status}`;
    }
  }

  private async dispatchSingleRecipient(
    job: ServerScheduledMessageJob,
    recipient: ServerScheduledRecipient,
    sharedContext?: {
      mediaPayload: { base64: string; mimeType: string; dataUrl: string; ext: string } | null;
      safeImageFilename: string;
      waMediaId?: string | null;
      waMediaUploadError?: string | null;
    }
  ): Promise<{
    method: NonNullable<ServerScheduledMessageJob['deliveryMethod']>;
    note: string;
    ok: boolean;
    unconfigured?: boolean;
  }> {
    const cleanPhoneDigits = recipient.target.replace(/[^0-9]/g, '');
    const e164Phone = recipient.target.trim().startsWith('+')
      ? recipient.target.trim()
      : cleanPhoneDigits
      ? `+${cleanPhoneDigits}`
      : recipient.target.trim();

    const mediaPayload =
      sharedContext !== undefined
        ? sharedContext.mediaPayload
        : job.hasMedia
        ? this.readMediaPayload(job.id)
        : null;
    const publicImageUrl =
      job.mediaUrl && isSafeExternalWebhookUrl(job.mediaUrl) ? job.mediaUrl : null;
    const safeImageFilename =
      sharedContext?.safeImageFilename ||
      `${(job.mediaTitle || 'friday-card')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 40) || 'friday-card'}.${mediaPayload?.ext || 'png'}`;

    const hasWaCloud = Boolean(
      process.env.WHATSAPP_ACCESS_TOKEN?.trim() && process.env.WHATSAPP_PHONE_NUMBER_ID?.trim()
    );
    const hasTwilioBase = Boolean(
      process.env.TWILIO_ACCOUNT_SID?.trim() && process.env.TWILIO_AUTH_TOKEN?.trim()
    );
    const hasTwilioWa = hasTwilioBase && Boolean(process.env.TWILIO_WHATSAPP_FROM?.trim());
    const hasTwilioSms = hasTwilioBase && Boolean(process.env.TWILIO_SMS_FROM?.trim());
    const hasResend = Boolean(
      process.env.RESEND_API_KEY?.trim() && process.env.RESEND_FROM_EMAIL?.trim()
    );
    const webhookUrl = process.env.AUTO_SEND_WEBHOOK_URL?.trim() || '';
    const hasWebhook = Boolean(webhookUrl && isSafeExternalWebhookUrl(webhookUrl));

    const carrierErrors: string[] = [];

    // 1. Real WhatsApp Business Cloud API (reuses single pre-uploaded media_id across all recipients!)
    if (job.channel === 'WHATSAPP' && hasWaCloud) {
      if (cleanPhoneDigits.length < 7) {
        carrierErrors.push(`Invalid WhatsApp phone number for ${recipient.name}`);
      } else {
        try {
          const waToken = process.env.WHATSAPP_ACCESS_TOKEN!.trim();
          const waPhoneId = process.env.WHATSAPP_PHONE_NUMBER_ID!.trim();
          let waImagePayload: Record<string, string> | null = null;

          if (sharedContext?.waMediaId) {
            waImagePayload = {
              id: sharedContext.waMediaId,
              caption: job.generatedMessage,
            };
          } else if (sharedContext?.waMediaUploadError) {
            carrierErrors.push(sharedContext.waMediaUploadError);
          } else if (mediaPayload && mediaPayload.mimeType === 'image/svg+xml') {
            carrierErrors.push(
              'Card image is stored as SVG; open the app to auto-upgrade it to PNG (or tap Attach Card) before sending via WhatsApp Cloud API.'
            );
          } else if (mediaPayload) {
            try {
              const mediaForm = new FormData();
              const binary = Buffer.from(mediaPayload.base64, 'base64');
              mediaForm.append('messaging_product', 'whatsapp');
              mediaForm.append('type', mediaPayload.mimeType);
              mediaForm.append(
                'file',
                new Blob([binary], { type: mediaPayload.mimeType }),
                safeImageFilename
              );
              const uploadRes = await fetch(
                `https://graph.facebook.com/v21.0/${encodeURIComponent(waPhoneId)}/media`,
                {
                  method: 'POST',
                  headers: { Authorization: `Bearer ${waToken}` },
                  body: mediaForm,
                  signal: AbortSignal.timeout(10000),
                }
              );
              if (uploadRes.ok) {
                const uploadData: any = await uploadRes.json().catch(() => null);
                if (uploadData?.id) {
                  waImagePayload = {
                    id: String(uploadData.id),
                    caption: job.generatedMessage,
                  };
                }
              } else {
                const detail = await this.extractErrorDetail(uploadRes);
                carrierErrors.push(`WhatsApp image upload failed: ${detail}`);
              }
            } catch (uploadErr: any) {
              carrierErrors.push(`WhatsApp media upload error: ${uploadErr?.message || 'timeout'}`);
            }
          }

          if (!waImagePayload && !mediaPayload && publicImageUrl) {
            waImagePayload = { link: publicImageUrl, caption: job.generatedMessage };
          }

          // Never silently downgrade an image/card job to text-only if media upload failed!
          if (job.hasMedia && !waImagePayload) {
            if (carrierErrors.length === 0) {
              carrierErrors.push('Card image file is missing on server — could not send WhatsApp image.');
            }
          } else {
            const waBody = waImagePayload
              ? {
                  messaging_product: 'whatsapp',
                  to: cleanPhoneDigits,
                  type: 'image',
                  image: waImagePayload,
                }
              : {
                  messaging_product: 'whatsapp',
                  to: cleanPhoneDigits,
                  type: 'text',
                  text: { body: job.generatedMessage },
                };
            const waRes = await fetch(
              `https://graph.facebook.com/v21.0/${encodeURIComponent(waPhoneId)}/messages`,
              {
                method: 'POST',
                headers: {
                  Authorization: `Bearer ${waToken}`,
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify(waBody),
                signal: AbortSignal.timeout(8000),
              }
            );
            if (waRes.ok) {
              return {
                method: 'whatsapp_cloud_api',
                note: `Delivered live${waImagePayload ? ' (with card image)' : ''} via WhatsApp Cloud API to ${recipient.name}`,
                ok: true,
              };
            }
            const detail = await this.extractErrorDetail(waRes);
            carrierErrors.push(`WhatsApp Cloud API failed: ${detail}`);
          }
        } catch (err: any) {
          carrierErrors.push(`WhatsApp Cloud API error: ${err?.message || 'network error'}`);
        }
      }
    }

    // 2. Real Twilio WhatsApp or SMS/MMS API (supports MediaUrl!)
    const wantsTwilioWa = job.channel === 'WHATSAPP' && hasTwilioWa;
    const wantsTwilioSms = job.channel === 'SMS' && hasTwilioSms;
    if (wantsTwilioWa || wantsTwilioSms) {
      if (cleanPhoneDigits.length < 7) {
        carrierErrors.push(`Invalid phone number for ${recipient.name}`);
      } else if (job.hasMedia && mediaPayload?.mimeType === 'image/svg+xml') {
        carrierErrors.push(
          'Card image is stored as SVG; open the app to auto-upgrade it to PNG (or tap Attach Card) before sending via Twilio.'
        );
      } else if (job.hasMedia && !publicImageUrl) {
        // Twilio requires a public HTTPS MediaUrl to send images — never silently send text-only!
        carrierErrors.push(
          `Twilio cannot send the attached card image without a public HTTPS APP_URL. Set APP_URL or use WhatsApp Cloud API / Resend Email / Webhook Relay.`
        );
      } else {
        try {
          const twilioSid = process.env.TWILIO_ACCOUNT_SID!.trim();
          const twilioToken = process.env.TWILIO_AUTH_TOKEN!.trim();
          const fromVal = wantsTwilioWa
            ? process.env.TWILIO_WHATSAPP_FROM!.trim()
            : process.env.TWILIO_SMS_FROM!.trim();
          const toVal = wantsTwilioWa ? `whatsapp:${e164Phone}` : e164Phone;
          const formParams: Record<string, string> = {
            From: fromVal,
            To: toVal,
            Body: job.generatedMessage,
          };
          if (publicImageUrl) {
            formParams.MediaUrl = publicImageUrl;
          }
          const form = new URLSearchParams(formParams);
          const authHeader = Buffer.from(`${twilioSid}:${twilioToken}`).toString('base64');
          const twRes = await fetch(
            `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(twilioSid)}/Messages.json`,
            {
              method: 'POST',
              headers: {
                Authorization: `Basic ${authHeader}`,
                'Content-Type': 'application/x-www-form-urlencoded',
              },
              body: form.toString(),
              signal: AbortSignal.timeout(15000),
            }
          );
          if (twRes.ok) {
            return {
              method: wantsTwilioWa ? 'twilio_whatsapp' : 'twilio_sms',
              note: `Delivered live${publicImageUrl ? ' (with card image)' : ''} via Twilio ${wantsTwilioWa ? 'WhatsApp' : 'SMS'} to ${recipient.name}`,
              ok: true,
            };
          }
          const detail = await this.extractErrorDetail(twRes);
          carrierErrors.push(`Twilio failed: ${detail}`);
        } catch (err: any) {
          carrierErrors.push(`Twilio error: ${err?.message || 'network error'}`);
        }
      }
    }

    // 3. Real Resend Email API (attaches PNG/JPEG/WebP image directly!)
    if (job.channel === 'EMAIL' && hasResend) {
      if (!recipient.target.includes('@')) {
        carrierErrors.push(`Invalid email address for ${recipient.name}`);
      } else if (job.hasMedia && !mediaPayload) {
        carrierErrors.push('Card image file is missing on server — could not attach image to email.');
      } else {
        try {
          const emailPayload: Record<string, any> = {
            from: process.env.RESEND_FROM_EMAIL!.trim(),
            to: [recipient.target.trim()],
            subject: job.title.replace(/^[^\w]+/, '').trim() || `Scheduled Message for ${recipient.name}`,
            text: job.generatedMessage,
          };
          if (mediaPayload) {
            emailPayload.attachments = [
              {
                filename: safeImageFilename,
                content: mediaPayload.base64,
              },
            ];
          }
          const emailRes = await fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${process.env.RESEND_API_KEY!.trim()}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(emailPayload),
            signal: AbortSignal.timeout(15000),
          });
          if (emailRes.ok) {
            return {
              method: 'resend_email',
              note: `Delivered live${mediaPayload ? ' (with card image)' : ''} via Email API to ${recipient.target}`,
              ok: true,
            };
          }
          const detail = await this.extractErrorDetail(emailRes);
          carrierErrors.push(`Email API failed: ${detail}`);
        } catch (err: any) {
          carrierErrors.push(`Email API error: ${err?.message || 'network error'}`);
        }
      }
    }

    // 4. Safe SSRF-Validated HTTPS Webhook Relay (includes image URL, data URL & base64!)
    if (hasWebhook) {
      try {
        const whRes = await fetch(webhookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            event: 'friday_scheduled_auto_send',
            jobId: job.id,
            title: job.title,
            occasionTopic: job.occasionTopic,
            channel: job.channel,
            recipientName: recipient.name,
            recipientTarget: recipient.target,
            message: job.generatedMessage,
            ...(mediaPayload
              ? {
                  mediaTitle: job.mediaTitle || safeImageFilename,
                  mediaFilename: safeImageFilename,
                  mediaMimeType: mediaPayload.mimeType,
                  mediaUrl: publicImageUrl,
                  mediaDataUrl: mediaPayload.dataUrl,
                  mediaBase64: mediaPayload.base64,
                }
              : publicImageUrl
              ? { mediaUrl: publicImageUrl }
              : {}),
            scheduledDate: job.date,
            scheduledTime: job.time,
            scheduledAtIso: job.scheduledAtIso,
            dispatchedAtIso: new Date().toISOString(),
          }),
          signal: AbortSignal.timeout(15000),
        });
        if (whRes.ok) {
          return {
            method: 'webhook_relay',
            note: `Delivered live${mediaPayload || publicImageUrl ? ' (with image)' : ''} via Webhook Relay to ${recipient.name}`,
            ok: true,
          };
        }
        const detail = await this.extractErrorDetail(whRes);
        carrierErrors.push(`Webhook relay failed: ${detail}`);
      } catch (err: any) {
        carrierErrors.push(`Webhook relay error: ${err?.message || 'network error'}`);
      }
    }

    // If a carrier was configured for this channel and failed, report the REAL failure!
    if (carrierErrors.length > 0) {
      return {
        method:
          job.channel === 'EMAIL' && hasResend
            ? 'resend_email'
            : hasWebhook
            ? 'webhook_relay'
            : wantsTwilioWa
            ? 'twilio_whatsapp'
            : wantsTwilioSms
            ? 'twilio_sms'
            : 'whatsapp_cloud_api',
        note: carrierErrors.join(' · '),
        ok: false,
      };
    }

    // No external cloud API configured for this channel: be 100% honest (do NOT fake 'sent'!)
    const noApiHint =
      job.channel === 'EMAIL'
        ? 'Connect Google Sign-In (Gmail) to send automatically with card image — no cloud API needed — or tap Send Image / Open.'
        : 'Ready in No-API mode! Tap Send Image / Send All Due, or poll /api/friday/due-queue from Android MacroDroid/Tasker or iOS Shortcuts.';
    return {
      method: 'manual_handoff',
      note: `Due & ready to send${job.hasMedia ? ' with saved card image' : ''} — ${noApiHint}`,
      ok: false,
      unconfigured: true,
    };
  }

  private async dispatchJob(
    job: ServerScheduledMessageJob,
    trigger: 'scheduled_timer' | 'manual_trigger'
  ): Promise<ServerScheduledMessageJob> {
    if (this.inFlightIds.has(job.id)) return job;
    this.inFlightIds.add(job.id);

    try {
      // Automatically write the message/answer server-side even when the app is closed if blank
      if (!String(job.generatedMessage || '').trim() && this.sqlAdapter?.onGenerateMessage) {
        try {
          const generated = await this.sqlAdapter.onGenerateMessage(job);
          if (generated && generated.trim()) {
            job.generatedMessage = generated.trim();
            job.updatedAtIso = new Date().toISOString();
            this.persistToDisk();
            this.sqlAdapter?.onUpsert?.(job);
          }
        } catch (genErr: any) {
          console.warn('[Friday Auto-Send Engine] background message write failed:', genErr?.message || genErr);
        }
      }

      const carrierStatus = this.getCarrierStatus();
      const hasCarrierForChannel =
        carrierStatus.webhookRelay ||
        (job.channel === 'WHATSAPP' && (carrierStatus.whatsappCloudApi || carrierStatus.twilioWhatsapp)) ||
        (job.channel === 'SMS' && carrierStatus.twilioSms) ||
        (job.channel === 'EMAIL' && carrierStatus.resendEmail);

      // Instant <1ms fast-path when no server carrier is configured (single write, zero 'sending' churn)
      if (!hasCarrierForChannel) {
        const nowMs = Date.now();
        const sentAtIso = new Date(nowMs).toISOString();
        const formattedSentAt = formatLocalTimeFromOffset(nowMs, job.timezoneOffsetMinutes);
        const noApiHint =
          job.channel === 'EMAIL'
            ? 'Connect Google Sign-In (Gmail) to send automatically with card image — no cloud API needed — or tap Send Image / Open.'
            : 'Ready in No-API mode! Tap Send Image / Send All Due, or poll /api/friday/due-queue from Android MacroDroid/Tasker or iOS Shortcuts.';
        const note = `Due & ready to send${job.hasMedia ? ' with saved card image' : ''} — ${noApiHint}`;
        job.attempts = (job.attempts || 0) + 1;
        job.deliveryStatus = 'ready_to_send';
        job.sentAt = undefined;
        job.sentAtIso = undefined;
        job.deliveryMethod = 'manual_handoff';
        job.dispatchedByServer = false;
        job.deliveryNote = note;
        job.notes = `${trigger === 'scheduled_timer' ? `Reached schedule (${formattedSentAt}) — ` : ''}${note}`;
        job.updatedAtIso = sentAtIso;
        this.persistToDisk();
        this.sqlAdapter?.onUpsert?.(job);
        console.log(`[Friday Auto-Send Engine] Ready (no carrier configured): ${job.title}`);
        return job;
      }

      job.deliveryStatus = 'sending';
      job.attempts = (job.attempts || 0) + 1;
      job.updatedAtIso = new Date().toISOString();
      this.persistToDisk();
      this.sqlAdapter?.onUpsert?.(job);

      const targets =
        Array.isArray(job.recipients) && job.recipients.length > 0
          ? job.recipients
          : [{ name: job.recipientName || 'Recipient', target: job.recipientTarget || '' }];

      // Read attached card image from Cloud SQL (or disk fallback) ONCE per job
      const mediaPayload = job.hasMedia ? await this.readMediaPayloadAsync(job.id) : null;
      const safeImageFilename = `${(job.mediaTitle || 'friday-card')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 40) || 'friday-card'}.${mediaPayload?.ext || 'png'}`;

      // For WhatsApp Cloud API multi-recipient sends, upload the card image ONCE and reuse media_id!
      let waMediaId: string | null = null;
      let waMediaUploadError: string | null = null;
      if (job.channel === 'WHATSAPP' && carrierStatus.whatsappCloudApi && mediaPayload) {
        if (mediaPayload.mimeType === 'image/svg+xml') {
          waMediaUploadError =
            'Card image is stored as SVG; open the app to auto-upgrade it to PNG (or tap Attach Card) before sending via WhatsApp Cloud API.';
        } else {
          try {
            const waToken = process.env.WHATSAPP_ACCESS_TOKEN!.trim();
            const waPhoneId = process.env.WHATSAPP_PHONE_NUMBER_ID!.trim();
            const mediaForm = new FormData();
            const binary = Buffer.from(mediaPayload.base64, 'base64');
            mediaForm.append('messaging_product', 'whatsapp');
            mediaForm.append('type', mediaPayload.mimeType);
            mediaForm.append(
              'file',
              new Blob([binary], { type: mediaPayload.mimeType }),
              safeImageFilename
            );
            const uploadRes = await fetch(
              `https://graph.facebook.com/v21.0/${encodeURIComponent(waPhoneId)}/media`,
              {
                method: 'POST',
                headers: { Authorization: `Bearer ${waToken}` },
                body: mediaForm,
                signal: AbortSignal.timeout(10000),
              }
            );
            if (uploadRes.ok) {
              const uploadData: any = await uploadRes.json().catch(() => null);
              if (uploadData?.id) {
                waMediaId = String(uploadData.id);
              } else {
                waMediaUploadError = 'WhatsApp image upload returned no media id.';
              }
            } else {
              const detail = await this.extractErrorDetail(uploadRes);
              waMediaUploadError = `WhatsApp image upload failed: ${detail}`;
            }
          } catch (uploadErr: any) {
            waMediaUploadError = `WhatsApp media upload error: ${uploadErr?.message || 'timeout'}`;
          }
        }
      }

      const sharedContext = {
        mediaPayload,
        safeImageFilename,
        waMediaId,
        waMediaUploadError,
      };
      const results = await Promise.all(
        targets.map((r) => this.dispatchSingleRecipient(job, r, sharedContext))
      );
      const nowMs = Date.now();
      const sentAtIso = new Date(nowMs).toISOString();
      const formattedSentAt = formatLocalTimeFromOffset(nowMs, job.timezoneOffsetMinutes);

      const okResults = results.filter((r) => r.ok);
      const unconfiguredOnly = results.length > 0 && results.every((r) => r.unconfigured);
      const recipientSummary =
        targets.length > 1
          ? `${targets.length} contacts (${targets.map((t) => t.name).join(', ')})`
          : targets[0].name;

      if (okResults.length > 0) {
        const primaryMethod = okResults[0].method;
        const failedCount = results.length - okResults.length;
        const failedNote = failedCount > 0
          ? ` · ${failedCount} failed: ${results.find((r) => !r.ok)?.note || 'error'}`
          : '';
        job.deliveryStatus = 'sent';
        job.sentAt = formattedSentAt;
        job.sentAtIso = sentAtIso;
        job.deliveryMethod = primaryMethod;
        job.dispatchedByServer = true;
        job.deliveryNote = `Sent live via ${primaryMethod.replace(/_/g, ' ')} to ${okResults.length}/${targets.length} (${recipientSummary}) at ${formattedSentAt}${failedNote}`;
        job.notes = job.deliveryNote;
        console.log(`[Friday Auto-Send Engine] Sent: ${job.deliveryNote}`);
      } else if (unconfiguredOnly) {
        job.deliveryStatus = 'ready_to_send';
        job.sentAt = undefined;
        job.sentAtIso = undefined;
        job.deliveryMethod = 'manual_handoff';
        job.dispatchedByServer = false;
        job.deliveryNote = results[0].note;
        job.notes = `${trigger === 'scheduled_timer' ? `Reached schedule (${formattedSentAt}) — ` : ''}${results[0].note}`;
        console.log(`[Friday Auto-Send Engine] Ready (no carrier configured): ${job.title}`);
      } else {
        job.deliveryStatus = 'failed';
        job.sentAt = undefined;
        job.sentAtIso = undefined;
        job.deliveryMethod = results[0]?.method;
        job.dispatchedByServer = false;
        const reason = results.find((r) => !r.ok)?.note || 'Carrier delivery failed.';
        job.deliveryNote = `Delivery failed at ${formattedSentAt}: ${reason}`;
        job.notes = job.deliveryNote;
        console.warn(`[Friday Auto-Send Engine] Failed: ${job.deliveryNote}`);
      }

      job.updatedAtIso = sentAtIso;
      this.persistToDisk();
      this.sqlAdapter?.onUpsert?.(job);
      return job;
    } catch (err: any) {
      job.deliveryStatus = 'failed';
      job.dispatchedByServer = false;
      job.deliveryNote = `Dispatch error: ${err?.message || 'Unknown error'}`;
      job.updatedAtIso = new Date().toISOString();
      this.persistToDisk();
      this.sqlAdapter?.onUpsert?.(job);
      return job;
    } finally {
      this.inFlightIds.delete(job.id);
    }
  }
}
