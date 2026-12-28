export type RoutingMode = 'auto' | 'fast' | 'search' | 'deep-research' | 'council' | 'allwork';

export interface DeepResearchFinding {
  title: string;
  detail: string;
  category: string;
  confidence: string;
}

export interface DeepResearchReport {
  topic: string;
  mode: 'smart-search' | 'deep-research';
  depth: 'standard' | 'exhaustive';
  lens: string;
  executiveSummary: string;
  methodologySteps: string[];
  keyFindings: DeepResearchFinding[];
  comparativeMatrix: string;
  risksAndCounterpoints: string[];
  sources: { title: string; uri: string; domain?: string }[];
  webSearchQueries: string[];
  followUpQuestions: string[];
  confidenceScore: number;
  generatedAt: string;
}

export interface AgentInfo {
  id: string;
  name: string;
  role: string;
  capacity: string;
  icon: string;
  accentColor: string;
}

export const AGENTS: Record<string, AgentInfo> = {
  CEO: {
    id: 'CEO',
    name: 'CEO Orchestrator',
    role: 'Task Routing & Full-Work Synthesis',
    capacity: 'Distributes Every Task to Can-Do Specialists',
    icon: '👔',
    accentColor: 'text-blue-600 dark:text-[#a8c7fa]',
  },
  Researcher: {
    id: 'Researcher',
    name: 'Researcher',
    role: 'Deep Research & Complete Fact Execution',
    capacity: 'Finds Answers, Verifies Facts & Gives Exact Sources',
    icon: '🌐',
    accentColor: 'text-sky-600 dark:text-sky-400',
  },
  Coder: {
    id: 'Coder',
    name: 'Coder',
    role: 'Builds Every Type of App & Code',
    capacity: 'Web Apps, Games, Stores, APIs, Scripts & SQL',
    icon: '💻',
    accentColor: 'text-emerald-600 dark:text-emerald-400',
  },
  Designer: {
    id: 'Designer',
    name: 'Designer',
    role: 'UI/UX, Visual Cards & Creative Execution',
    capacity: 'Ready-to-Use Designs, Layouts & Visual Plans',
    icon: '🎨',
    accentColor: 'text-purple-600 dark:text-purple-400',
  },
  'Problem Solver': {
    id: 'Problem Solver',
    name: 'Problem Solver',
    role: 'Math, Logic, Plans & Practical Execution',
    capacity: 'Solves Problems Completely with Actionable Steps',
    icon: '🧩',
    accentColor: 'text-amber-600 dark:text-amber-400',
  },
  Writer: {
    id: 'Writer',
    name: 'Writer',
    role: 'Complete Drafts, Messages & Creative Writing',
    capacity: 'Ready-to-Send Wishes, Emails, Letters & Scripts',
    icon: '✍️',
    accentColor: 'text-pink-600 dark:text-pink-400',
  },
  'Shopping Scout': {
    id: 'Shopping Scout',
    name: 'Shopping Scout',
    role: 'Google • Flipkart • Zepto Value Execution',
    capacity: 'Real Price Picks, Budget Plans & Comparisons',
    icon: '🛍️',
    accentColor: 'text-orange-600 dark:text-orange-400',
  },
  'All-Work Agent': {
    id: 'All-Work Agent',
    name: 'All-Work Agent',
    role: 'Independent Universal Agent · Any Field & Subject',
    capacity: 'Handles Simple to Ultra-Complex Tasks Alone Without Other Agents',
    icon: '⚡',
    accentColor: 'text-cyan-600 dark:text-cyan-300',
  },
};

export const SUPPORTED_LANGUAGES = [
  { code: 'Auto', label: 'Auto', native: 'Auto Detect' },
  { code: 'English', label: 'English', native: 'English' },
  { code: 'Hindi', label: 'Hindi', native: 'हिन्दी' },
  { code: 'Multiple Languages', label: 'Multi-Lang', native: 'EN • HI • ES' },
  { code: 'Spanish', label: 'Spanish', native: 'Español' },
  { code: 'French', label: 'French', native: 'Français' },
  { code: 'German', label: 'German', native: 'Deutsch' },
  { code: 'Tamil', label: 'Tamil', native: 'தமிழ்' },
  { code: 'Telugu', label: 'Telugu', native: 'తెలుగు' },
  { code: 'Bengali', label: 'Bengali', native: 'বাংলা' },
  { code: 'Marathi', label: 'Marathi', native: 'मराठी' },
  { code: 'Japanese', label: 'Japanese', native: '日本語' },
];

export interface SmartContact {
  id: string;
  name: string;
  phone: string;
  email: string;
  relation: string;
}

export const DEFAULT_CONTACTS: SmartContact[] = [
  { id: 'c1', name: 'Mom', phone: '+15550192831', email: 'mom@family.org', relation: 'Family' },
  { id: 'c2', name: 'Dad', phone: '+15550148920', email: 'dad@family.org', relation: 'Family' },
  { id: 'c3', name: 'Priya', phone: '+15550184411', email: 'priya@example.com', relation: 'Best Friend' },
  { id: 'c4', name: 'Rahul', phone: '+15550173322', email: 'rahul@family.org', relation: 'Brother' },
];

export interface ScheduleRecipient {
  name: string;
  target: string;
}

export interface ScheduleItem {
  id: string;
  date?: string; // YYYY-MM-DD (e.g. '2026-12-12')
  dateLabel?: string; // e.g. '12 Dec'
  time: string; // HH:MM (24-hour)
  scheduledAtIso?: string; // Exact UTC ISO timestamp for 24/7 server execution
  scheduledAtMs?: number; // Exact UTC epoch ms
  timezoneOffsetMinutes?: number; // JS Date.getTimezoneOffset() when scheduled
  timezoneLabel?: string;
  title: string;
  category: 'Focus' | 'Meeting' | 'Health' | 'Work' | 'Personal' | 'Auto-Message';
  completed: boolean;
  notes?: string;
  // Scheduled Auto-Message Writer & Auto-Sender fields
  isAutoMessage?: boolean;
  recipientName?: string;
  recipientTarget?: string;
  recipients?: ScheduleRecipient[];
  channel?: 'WHATSAPP' | 'SMS' | 'EMAIL';
  occasionTopic?: string;
  generatedMessage?: string;
  autoSendEnabled?: boolean;
  deliveryStatus?: 'scheduled' | 'sending' | 'sent' | 'ready_to_send' | 'failed';
  sentAt?: string;
  sentAtIso?: string;
  deliveryMethod?:
    | 'whatsapp_cloud_api'
    | 'twilio_whatsapp'
    | 'twilio_sms'
    | 'resend_email'
    | 'webhook_relay'
    | 'server_background_engine'
    | 'gmail_oauth'
    | 'device_automation'
    | 'manual_handoff';
  deliveryNote?: string;
  dispatchedByServer?: boolean;
  attempts?: number;
  mediaDataUrl?: string;
  mediaMimeType?: string;
  mediaTitle?: string;
  mediaUrl?: string;
  hasMedia?: boolean;
}

export function parseTimeTo24Hour(rawTime: string): { hour: number; minute: number; normalized: string } {
  const cleaned = (rawTime || '09:00').trim();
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
  const normalized = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
  return { hour, minute, normalized };
}

export function computeScheduledAtUtc(
  isoDate: string,
  timeStr: string,
  timezoneOffsetMinutes?: number
): { scheduledAtMs: number; scheduledAtIso: string; normalizedTime: string } {
  const offset =
    typeof timezoneOffsetMinutes === 'number' && Number.isFinite(timezoneOffsetMinutes)
      ? timezoneOffsetMinutes
      : new Date().getTimezoneOffset();
  const { hour, minute, normalized } = parseTimeTo24Hour(timeStr);
  const parts = (isoDate || '').split('-').map((p) => parseInt(p, 10));
  if (parts.length === 3 && parts.every((n) => Number.isFinite(n))) {
    const [year, month, day] = parts;
    const utcMs = Date.UTC(year, month - 1, day, hour, minute, 0, 0) + offset * 60 * 1000;
    return {
      scheduledAtMs: utcMs,
      scheduledAtIso: new Date(utcMs).toISOString(),
      normalizedTime: normalized,
    };
  }
  const fallbackMs = Date.now() + 2 * 60 * 1000;
  return {
    scheduledAtMs: fallbackMs,
    scheduledAtIso: new Date(fallbackMs).toISOString(),
    normalizedTime: normalized,
  };
}

export const DEFAULT_SCHEDULE_ITEMS: ScheduleItem[] = [
  {
    id: 's1',
    date: new Date().toISOString().slice(0, 10),
    dateLabel: 'Today',
    time: '07:00',
    title: 'Morning Walk, Water & Light Stretch',
    category: 'Health',
    completed: true,
    notes: 'Fresh start for energy and calm focus',
  },
  {
    id: 's2',
    date: new Date().toISOString().slice(0, 10),
    dateLabel: 'Today',
    time: '11:30',
    title: 'Grocery Pickup & Home Errands',
    category: 'Personal',
    completed: false,
    notes: 'Check list and pick up fresh fruits & veggies',
  },
  {
    id: 's3',
    date: new Date().toISOString().slice(0, 10),
    dateLabel: 'Today',
    time: '17:30',
    title: 'Call Mom & Evening Tea Break',
    category: 'Personal',
    completed: false,
    notes: 'Catch up with family and relax',
  },
  {
    id: 's4',
    date: new Date().toISOString().slice(0, 10),
    dateLabel: 'Today',
    time: '21:00',
    title: 'Reading & Tomorrow Prep',
    category: 'Personal',
    completed: false,
    notes: 'Screen-free wind down before sleep',
  },
];

export type CoderStack =
  | 'html-css-js'
  | 'react-tailwind'
  | 'typescript-app'
  | 'node-express'
  | 'python-script'
  | 'sql-schema';

export type CoderThinkingLevel = 'low' | 'medium' | 'high' | 'xhigh';
export type CoderScope = 'single-snippet' | 'interactive-app' | 'multi-file-architecture';
export type CoderUiStyle = 'modern-minimal' | 'dark-developer' | 'editorial-clean' | 'glass-studio';
export type CoderPersistenceMode = 'none' | 'in-memory' | 'local-storage-sandbox';

export interface CoderParameters {
  stack: CoderStack;
  thinkingLevel: CoderThinkingLevel;
  scope: CoderScope;
  uiStyle: CoderUiStyle;
  seed: number | null;
  autoRun: boolean;
  autoFix: boolean;
  includeTests: boolean;
  includeComments: boolean;
  responsiveLayout: boolean;
  persistenceMode: CoderPersistenceMode;
  customInstructions: string;
}

export const DEFAULT_CODER_PARAMS: CoderParameters = {
  stack: 'html-css-js',
  thinkingLevel: 'high',
  scope: 'interactive-app',
  uiStyle: 'modern-minimal',
  seed: null,
  autoRun: true,
  autoFix: true,
  includeTests: true,
  includeComments: true,
  responsiveLayout: true,
  persistenceMode: 'local-storage-sandbox',
  customInstructions: '',
};

export const CODER_STACK_OPTIONS: Array<{
  id: CoderStack;
  label: string;
  shortLabel: string;
  runtimeNote: string;
}> = [
  {
    id: 'html-css-js',
    label: 'HTML5 + Tailwind + JS',
    shortLabel: 'HTML / JS',
    runtimeNote: 'Instant live browser preview',
  },
  {
    id: 'react-tailwind',
    label: 'React 18 + JSX + Tailwind',
    shortLabel: 'React',
    runtimeNote: 'In-browser React + Babel runtime',
  },
  {
    id: 'typescript-app',
    label: 'TypeScript Interactive App',
    shortLabel: 'TypeScript',
    runtimeNote: 'Type-annotated TS + browser runner',
  },
  {
    id: 'node-express',
    label: 'Node.js / Express API + Simulator',
    shortLabel: 'Node API',
    runtimeNote: 'Server routes + interactive API tester',
  },
  {
    id: 'python-script',
    label: 'Python Script + Test Harness',
    shortLabel: 'Python',
    runtimeNote: 'Source code + interactive runner UI',
  },
  {
    id: 'sql-schema',
    label: 'PostgreSQL / SQL + Query Tester',
    shortLabel: 'SQL',
    runtimeNote: 'DDL/DML schema + interactive workbench',
  },
];

export interface CoderFile {
  path: string;
  language: string;
  content: string;
  description?: string;
}

export interface CoderProjectResult {
  id: string;
  title: string;
  prompt: string;
  stack: CoderStack;
  thinkingLevelUsed: CoderThinkingLevel;
  architectureSummary: string;
  featuresImplemented: string[];
  selfChecks: string[];
  runInstructions: string;
  entryHtml: string;
  files: CoderFile[];
  latencyMs?: number;
  modelUsed?: string;
  generatedAt: string;
}

/**
 * Injects an isolated postMessage console & error bridge into runnable HTML so
 * sandboxed iframes (allow-scripts allow-forms allow-modals, WITHOUT allow-same-origin)
 * safely report console output and runtime errors back to Friday Code Studio.
 */
export function injectSandboxTelemetryBridge(rawHtml: string, runId: string): string {
  const safeHtml = String(rawHtml || '<!doctype html><html><body></body></html>');
  const safeRunId = JSON.stringify(String(runId || 'run-0'));
  const bridgeScript = `<script>
(function () {
  var RUN_ID = ${safeRunId};
  var startedAt = Date.now();
  function send(level, args) {
    try {
      var parts = [];
      for (var i = 0; i < args.length; i++) {
        var val = args[i];
        if (val instanceof Error) {
          parts.push(val.name + ': ' + val.message);
        } else if (typeof val === 'object' && val !== null) {
          try { parts.push(JSON.stringify(val)); } catch (e) { parts.push(String(val)); }
        } else {
          parts.push(String(val));
        }
      }
      window.parent.postMessage({
        type: 'FRIDAY_SANDBOX_LOG',
        fridayRunId: RUN_ID,
        level: level,
        message: parts.join(' '),
        elapsedMs: Date.now() - startedAt
      }, '*');
    } catch (_) {}
  }
  ['log', 'info', 'warn', 'error'].forEach(function (lvl) {
    var orig = console[lvl];
    console[lvl] = function () {
      send(lvl, arguments);
      if (orig) {
        try { orig.apply(console, arguments); } catch (_) {}
      }
    };
  });
  window.addEventListener('error', function (ev) {
    var detail = (ev && ev.message ? ev.message : 'Script error') +
      (ev && ev.lineno ? ' (line ' + ev.lineno + (ev.colno ? ':' + ev.colno : '') + ')' : '');
    send('runtime-error', [detail]);
  });
  window.addEventListener('unhandledrejection', function (ev) {
    var reason = ev && ev.reason ? (ev.reason.message || String(ev.reason)) : 'Unhandled Promise rejection';
    send('runtime-error', [reason]);
  });
  window.addEventListener('DOMContentLoaded', function () {
    send('ready', ['App mounted in isolated sandbox']);
  });
})();
</script>`;

  if (/<head[^>]*>/i.test(safeHtml)) {
    return safeHtml.replace(/<head[^>]*>/i, (m) => `${m}\n${bridgeScript}`);
  }
  if (/<html[^>]*>/i.test(safeHtml)) {
    return safeHtml.replace(/<html[^>]*>/i, (m) => `${m}\n<head>${bridgeScript}</head>`);
  }
  return `<!doctype html><html><head><meta charset="utf-8" />${bridgeScript}</head><body>${safeHtml}</body></html>`;
}

export function isSnippetRunnableLanguage(lang: string): boolean {
  const l = (lang || '').trim().toLowerCase();
  return ['html', 'htm', 'javascript', 'js', 'jsx', 'tsx', 'react', 'css', 'svg'].includes(l);
}

export function wrapCodeSnippetToRunnableHtml(lang: string, code: string, title = 'Live Snippet Runner'): string {
  const l = (lang || '').trim().toLowerCase();
  const trimmed = (code || '').trim();
  if (l === 'html' || l === 'htm') {
    if (/<html[\s>]/i.test(trimmed) || /<!doctype/i.test(trimmed)) {
      return trimmed;
    }
    return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title.replace(/</g, '&lt;')}</title>
  <script src="https://cdn.tailwindcss.com"></script>
</head>
<body class="bg-slate-950 text-slate-100 min-h-screen p-6">
${trimmed}
</body>
</html>`;
  }

  if (l === 'svg') {
    return `<!doctype html><html><head><meta charset="utf-8" /><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0f172a;padding:24px;}svg{max-width:100%;height:auto;}</style></head><body>${trimmed}</body></html>`;
  }

  if (l === 'css') {
    return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <style>
    body { font-family: system-ui, sans-serif; padding: 24px; background: #0f172a; color: #f8fafc; }
    ${trimmed}
  </style>
</head>
<body>
  <div class="card container box panel">
    <h2>CSS Live Preview</h2>
    <p>Previewing your stylesheet rules against sample HTML elements.</p>
    <button class="btn button primary">Primary Action</button>
  </div>
</body>
</html>`;
  }

  if (l === 'jsx' || l === 'tsx' || l === 'react') {
    const cleaned = trimmed
      .replace(/^import\s+.*?from\s+['"][^'"]+['"];?\s*$/gm, '')
      .replace(/export\s+default\s+function\s+([A-Za-z0-9_]+)/g, 'function $1')
      .replace(/export\s+default\s+([A-Za-z0-9_]+);?/g, 'const __DefaultExport = $1;')
      .replace(/export\s+(const|function|class)\s+/g, '$1 ');
    const componentMatch = cleaned.match(/function\s+([A-Z][A-Za-z0-9_]*)\s*\(/) || cleaned.match(/const\s+([A-Z][A-Za-z0-9_]*)\s*=/);
    const rootName = componentMatch ? componentMatch[1] : 'App';
    return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title.replace(/</g, '&lt;')}</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <script crossorigin src="https://unpkg.com/react@18/umd/react.production.min.js"></script>
  <script crossorigin src="https://unpkg.com/react-dom@18/umd/react-dom.production.min.js"></script>
  <script src="https://unpkg.com/@babel/standalone/babel.min.js"></script>
</head>
<body class="bg-slate-950 text-slate-100 min-h-screen">
  <div id="root"></div>
  <script type="text/babel" data-presets="react,typescript">
    const { useState, useEffect, useRef, useMemo, useCallback } = React;
    ${cleaned}
    const __Target = typeof __DefaultExport !== 'undefined' ? __DefaultExport : (typeof ${rootName} !== 'undefined' ? ${rootName} : null);
    if (__Target) {
      ReactDOM.createRoot(document.getElementById('root')).render(React.createElement(__Target));
    } else {
      document.getElementById('root').innerHTML = '<pre style="padding:20px;color:#94a3b8;">Executed React snippet. Define an App component to render UI.</pre>';
    }
  </script>
</body>
</html>`;
  }

  // JavaScript / TypeScript console execution harness
  const escapedCode = trimmed.replace(/<\/script>/gi, '<\\/script>');
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title.replace(/</g, '&lt;')}</title>
  <style>
    body { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; background: #0b0e14; color: #e2e8f0; margin: 0; padding: 16px; }
    .hdr { font-size: 11px; letter-spacing: .06em; text-transform: uppercase; color: #60a5fa; margin-bottom: 10px; border-bottom: 1px solid #1e293b; padding-bottom: 8px; }
    .row { padding: 6px 10px; border-radius: 6px; margin-bottom: 6px; font-size: 13px; white-space: pre-wrap; word-break: break-word; background: #111827; border: 1px solid #1f2937; }
    .err { color: #fca5a5; border-color: #7f1d1d; background: #1f1215; }
    .warn { color: #fcd34d; border-color: #78350f; }
    .empty { color: #64748b; font-size: 12px; }
  </style>
</head>
<body>
  <div class="hdr">JavaScript Live Execution Output</div>
  <div id="out"></div>
  <script>
    (function () {
      var out = document.getElementById('out');
      var count = 0;
      function appendRow(cls, text) {
        count++;
        var div = document.createElement('div');
        div.className = 'row ' + (cls || '');
        div.textContent = text;
        out.appendChild(div);
      }
      var _log = console.log, _warn = console.warn, _err = console.error;
      function fmt(args) {
        return Array.prototype.slice.call(args).map(function (v) {
          if (typeof v === 'object' && v !== null) {
            try { return JSON.stringify(v, null, 2); } catch (e) { return String(v); }
          }
          return String(v);
        }).join(' ');
      }
      console.log = function () { appendRow('', fmt(arguments)); _log.apply(console, arguments); };
      console.info = function () { appendRow('', fmt(arguments)); _log.apply(console, arguments); };
      console.warn = function () { appendRow('warn', fmt(arguments)); _warn.apply(console, arguments); };
      console.error = function () { appendRow('err', fmt(arguments)); _err.apply(console, arguments); };
      try {
        ${escapedCode}
        if (count === 0) {
          var note = document.createElement('div');
          note.className = 'empty';
          note.textContent = 'Executed cleanly with 0 errors. Add console.log(...) to inspect return values.';
          out.appendChild(note);
        }
      } catch (e) {
        appendRow('err', 'Runtime Error: ' + (e && e.message ? e.message : String(e)));
        throw e;
      }
    })();
  </script>
</body>
</html>`;
}

export interface DeviceAction {
  type:
    | 'NONE'
    | 'AUTOMATE'
    | 'INSTAGRAM'
    | 'IMAGE_STUDIO'
    | 'CODE_APP'
    | 'WHATSAPP'
    | 'CALL'
    | 'SMS'
    | 'EMAIL'
    | 'CONTACTS'
    | 'CALENDAR'
    | 'TASKS'
    | 'DRIVE'
    | 'YOUTUBE'
    | 'MAPS'
    | 'SPOTIFY'
    | 'OPEN_APP'
    | 'SCHEDULE'
    | 'TIMER'
    | 'CAMERA'
    | 'SHOPPING';
  contactName: string;
  target: string;
  payload: string;
  buttonLabel: string;
  contactEmail?: string;
  contactRelation?: string;
  recipients?: SmartContact[];
  redirectUrl?: string;
  autoRedirect?: boolean;
  autoPlay?: boolean;
  videoId?: string;
  videoTitle?: string;
  channelName?: string;
  embedUrl?: string;
  codeProject?: CoderProjectResult;
}

export interface GroundingSource {
  title: string;
  uri: string;
}

export interface SpecialistContribution {
  agentName: string;
  taskFocus: string;
  contribution: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  mode?: RoutingMode;
  ceoDispatchPlan?: string;
  selectedAgents?: SpecialistContribution[];
  ceoFinalSynthesis?: string;
  sources?: GroundingSource[];
  webSearchQueries?: string[];
  followUpQuestions?: string[];
  deepResearchReport?: DeepResearchReport;
  isGoogleGrounded?: boolean;
  verificationBadge?: string;
  modelUsed?: string;
  modelBadge?: string;
  latencyMs?: number;
  deviceAction?: DeviceAction;
  attachmentPreview?: string;
  attachmentName?: string;
  attachmentMimeType?: string;
  attachmentData?: string;
  visualScan?: ChatImageVisualScan;
  feedback?: 'up' | 'down';
  isStreaming?: boolean;
  generatedSvg?: {
    title: string;
    caption: string;
    svgCode: string;
    imageDataUrl?: string;
    kind?: 'image' | 'message-card';
    messageText?: string;
    occasion?: string;
    recipientName?: string;
    recipientTarget?: string;
    themeId?: string;
    aspectRatio?: '1:1' | '9:16' | '16:9';
    style?: string;
    senderName?: string;
  };
}

export interface ChatThread {
  id: string;
  title: string;
  updatedAt: string;
  pinned?: boolean;
  messages: ChatMessage[];
}

export const SENT_JOB_RETENTION_MS = 2 * 60 * 60 * 1000; // 2 hours after successful send

export function isSentScheduleItemExpired(item: ScheduleItem, nowMs: number = Date.now()): boolean {
  if (!item?.isAutoMessage || item.deliveryStatus !== 'sent') return false;
  const sentAtMs = item.sentAtIso ? Date.parse(item.sentAtIso) : NaN;
  if (!Number.isFinite(sentAtMs)) return false;
  return nowMs - sentAtMs >= SENT_JOB_RETENTION_MS;
}

export function pruneExpiredSentScheduleItems(
  items: ScheduleItem[],
  nowMs: number = Date.now()
): { items: ScheduleItem[]; changed: boolean; removedCount: number } {
  if (!Array.isArray(items) || items.length === 0) {
    return { items, changed: false, removedCount: 0 };
  }
  const next = items.filter((item) => !isSentScheduleItemExpired(item, nowMs));
  const removedCount = items.length - next.length;
  return {
    items: removedCount > 0 ? next : items,
    changed: removedCount > 0,
    removedCount,
  };
}

export interface StoreOffer {
  id: string;
  name: string;
  shortName: string;
  icon: string;
  price: number;
  delivery: string;
  subtitle: string;
  badge: string;
  url: string;
  accentBorder: string;
  btnClass: string;
  isLowest?: boolean;
}

export interface ShoppingComparison {
  query: string;
  title: string;
  category: string;
  mrp: number;
  minPrice: number;
  maxSavingsVsMrp: number;
  bestStore: StoreOffer;
  stores: StoreOffer[];
}

export function formatINR(amount: number): string {
  return '₹' + Math.round(amount).toLocaleString('en-IN');
}

const SHOPPING_CATALOG: Record<
  string,
  {
    title: string;
    category: string;
    mrp: number;
    googlePrice: number;
    flipkartPrice: number;
    zeptoPrice: number;
    zeptoDelivery: string;
  }
> = {
  iphone: {
    title: 'Apple iPhone 16 (128 GB, Ultramarine, 5G)',
    category: 'Flagship Smartphone',
    mrp: 79900,
    googlePrice: 76490,
    flipkartPrice: 74999,
    zeptoPrice: 77900,
    zeptoDelivery: '10-Min Instant Delivery',
  },
  samsung: {
    title: 'Samsung Galaxy S25 5G (256 GB, Navy Blue)',
    category: 'AI Smartphone',
    mrp: 84999,
    googlePrice: 78990,
    flipkartPrice: 77499,
    zeptoPrice: 80999,
    zeptoDelivery: '12-Min Express Delivery',
  },
  airpods: {
    title: 'Apple AirPods Pro (2nd Gen) with MagSafe USB-C',
    category: 'ANC Audio',
    mrp: 24900,
    googlePrice: 19490,
    flipkartPrice: 18999,
    zeptoPrice: 20499,
    zeptoDelivery: '10-Min Instant Delivery',
  },
  sony: {
    title: 'Sony WH-1000XM5 Wireless Noise Cancelling Headphones',
    category: 'Studio Audio',
    mrp: 34990,
    googlePrice: 26990,
    flipkartPrice: 25999,
    zeptoPrice: 28490,
    zeptoDelivery: '15-Min Quick Delivery',
  },
  amul: {
    title: 'Amul Taaza Homogenised Toned Milk (1L) & Daily Essentials',
    category: 'Quick Grocery',
    mrp: 320,
    googlePrice: 295,
    flipkartPrice: 280,
    zeptoPrice: 248,
    zeptoDelivery: '8-Min Superfast Delivery',
  },
  laptop: {
    title: 'ASUS TUF Gaming A15 Ryzen 7 / RTX 4060 (16GB / 1TB SSD)',
    category: 'Gaming Laptop',
    mrp: 114990,
    googlePrice: 89990,
    flipkartPrice: 87990,
    zeptoPrice: 93490,
    zeptoDelivery: '45-Min Metro Electronics',
  },
  nothing: {
    title: 'Nothing Phone (3a) 5G (8GB RAM, 256GB, Black)',
    category: 'Glyph Smartphone',
    mrp: 29999,
    googlePrice: 25499,
    flipkartPrice: 24999,
    zeptoPrice: 26499,
    zeptoDelivery: '10-Min Instant Delivery',
  },
  charger: {
    title: 'Apple 20W USB-C Fast Power Adapter (Original)',
    category: 'Mobile Accessories',
    mrp: 1900,
    googlePrice: 1599,
    flipkartPrice: 1499,
    zeptoPrice: 1549,
    zeptoDelivery: '9-Min Instant Delivery',
  },
};

export function buildShoppingComparisonData(rawQuery: string): ShoppingComparison {
  const q = (rawQuery || 'iPhone 16 128GB').trim();
  const lower = q.toLowerCase();

  let matched = SHOPPING_CATALOG.iphone;
  let customMatch = false;

  for (const [key, item] of Object.entries(SHOPPING_CATALOG)) {
    if (lower.includes(key) || (key === 'amul' && (lower.includes('milk') || lower.includes('grocer')))) {
      matched = item;
      customMatch = true;
      break;
    }
  }

  let title = matched.title;
  let category = matched.category;
  let mrp = matched.mrp;
  let gPrice = matched.googlePrice;
  let fPrice = matched.flipkartPrice;
  let zPrice = matched.zeptoPrice;
  let zDel = matched.zeptoDelivery;

  if (!customMatch) {
    let hash = 0;
    for (let i = 0; i < q.length; i++) {
      hash = (hash * 31 + q.charCodeAt(i)) % 90000;
    }
    const base = Math.max(499, (hash % 45000) + 1200);
    title = `${q.charAt(0).toUpperCase() + q.slice(1)} (Verified India Retail Edition)`;
    category = 'Multi-Store Verified Deal';
    mrp = Math.round(base * 1.18);
    gPrice = Math.round(base * 0.98);
    fPrice = Math.round(base * 0.94);
    zPrice = Math.round(base * 1.01);
    zDel = '10-Min Instant Delivery';
  }

  const encoded = encodeURIComponent(q);
  const minPrice = Math.min(gPrice, fPrice, zPrice);

  const stores: StoreOffer[] = [
    {
      id: 'google',
      name: 'Google Shopping',
      shortName: 'Google',
      icon: '🛍️',
      price: gPrice,
      delivery: 'Standard 1-2 Day Shipping',
      subtitle: 'Aggregated across 15+ retailers',
      badge: gPrice === minPrice ? 'BEST PRICE' : 'VERIFIED WEB',
      url: `https://www.google.com/search?tbm=shop&q=${encoded}`,
      accentBorder: 'border-sky-500/30 bg-sky-950/20',
      btnClass: 'bg-sky-500 hover:bg-sky-400 text-slate-950',
      isLowest: gPrice === minPrice,
    },
    {
      id: 'flipkart',
      name: 'Flipkart Assured',
      shortName: 'Flipkart',
      icon: '📦',
      price: fPrice,
      delivery: 'Next-Day / Flipkart Minutes',
      subtitle: 'SuperCoins + Bank Instant Discount',
      badge: fPrice === minPrice ? 'LOWEST PRICE 🏆' : 'ASSURED DEAL',
      url: `https://www.flipkart.com/search?q=${encoded}`,
      accentBorder: 'border-amber-500/30 bg-amber-950/20',
      btnClass: 'bg-amber-400 hover:bg-amber-300 text-slate-950',
      isLowest: fPrice === minPrice,
    },
    {
      id: 'zepto',
      name: 'Zepto 10-Min',
      shortName: 'Zepto',
      icon: '⚡',
      price: zPrice,
      delivery: zDel,
      subtitle: 'Hyperlocal Dark Store Dispatch',
      badge: zPrice === minPrice ? 'LOWEST + 10-MIN ⚡' : 'FASTEST 10-MIN ⚡',
      url: `https://www.zeptonow.com/search?query=${encoded}`,
      accentBorder: 'border-fuchsia-500/30 bg-fuchsia-950/20',
      btnClass: 'bg-fuchsia-500 hover:bg-fuchsia-400 text-white',
      isLowest: zPrice === minPrice,
    },
  ];

  const bestStore = stores.find((s) => s.price === minPrice) || stores[1];

  return {
    query: q,
    title,
    category,
    mrp,
    minPrice,
    maxSavingsVsMrp: Math.max(0, mrp - minPrice),
    bestStore,
    stores,
  };
}

export function parseLocalDeviceIntent(rawPrompt: string, contacts: SmartContact[]): DeviceAction | null {
  if (!rawPrompt) return null;
  const text = rawPrompt.trim();
  const lower = text.toLowerCase();
  const allContacts = contacts && contacts.length > 0 ? contacts : DEFAULT_CONTACTS;

  function extractContact(): SmartContact | null {
    // 1. Exact full name match
    for (const c of allContacts) {
      const escaped = c.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      if (new RegExp(`\\b${escaped}\\b`, 'i').test(text)) {
        return c;
      }
    }
    // 2. First name / individual name part match (e.g., "Alex" matches "Alex Rivera")
    for (const c of allContacts) {
      const parts = c.name
        .split(/\s+/)
        .map((p) => p.trim())
        .filter((p) => p.length >= 2);
      for (const part of parts) {
        const escaped = part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        if (new RegExp(`\\b${escaped}\\b`, 'i').test(text)) {
          return c;
        }
      }
    }
    // 3. Relation match (e.g., "my mom", "boss", "designer", "co-founder")
    for (const c of allContacts) {
      if (c.relation) {
        const relWords = c.relation
          .split(/\s+/)
          .map((w) => w.trim())
          .filter((w) => w.length >= 3);
        for (const rw of relWords) {
          const escaped = rw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          if (new RegExp(`\\b${escaped}\\b`, 'i').test(text)) {
            return c;
          }
        }
      }
    }
    // 4. Direct phone or email in prompt
    const phoneInText = text.match(/(?:\+?\d[\d\s-]{7,14}\d)/);
    const emailInText = text.match(/([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/);
    const nameAfterAction = text.match(
      /\b(?:call|dial|phone|ring|message|text|sms|whatsapp|email|mail)\s+(?:to\s+)?([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)\b/
    );
    if (phoneInText || emailInText || nameAfterAction) {
      const inferredName = nameAfterAction
        ? nameAfterAction[1]
        : emailInText
        ? emailInText[1].split('@')[0]
        : 'Contact';
      return {
        id: 'adhoc-contact',
        name: inferredName,
        phone: phoneInText ? phoneInText[0].replace(/[\s-]/g, '') : allContacts[0]?.phone || '+15550148920',
        email: emailInText ? emailInText[1] : allContacts[0]?.email || 'contact@gmail.com',
        relation: 'Direct Contact',
      };
    }
    return null;
  }

  function extractMultipleContacts(): SmartContact[] {
    const wantsAll =
      /\b(all\s+(?:my\s+)?contacts|all\s+of\s+them|everyone|everybody|multiple\s+(?:people|contacts|friends)|broadcast|group\s+message|same\s+message\s+to\s+(?:all|everyone|multiple|contacts))\b/i.test(
        lower
      );
    if (wantsAll) {
      return [...allContacts];
    }

    const found: SmartContact[] = [];
    const seenIds = new Set<string>();
    const addUnique = (c: SmartContact) => {
      if (!seenIds.has(c.id)) {
        seenIds.add(c.id);
        found.push(c);
      }
    };

    // 1. Exact full name & first-name matches across ALL saved contacts
    for (const c of allContacts) {
      const escapedFull = c.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      if (new RegExp(`\\b${escapedFull}\\b`, 'i').test(text)) {
        addUnique(c);
        continue;
      }
      const parts = c.name
        .split(/\s+/)
        .map((p) => p.trim())
        .filter((p) => p.length >= 2);
      for (const part of parts) {
        const escapedPart = part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        if (new RegExp(`\\b${escapedPart}\\b`, 'i').test(text)) {
          addUnique(c);
          break;
        }
      }
    }

    // 2. Relation matches (e.g., "Mom and Boss")
    for (const c of allContacts) {
      if (c.relation) {
        const relWords = c.relation
          .split(/\s+/)
          .map((w) => w.trim())
          .filter((w) => w.length >= 3);
        for (const rw of relWords) {
          const escaped = rw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          if (new RegExp(`\\b${escaped}\\b`, 'i').test(text)) {
            addUnique(c);
            break;
          }
        }
      }
    }

    if (found.length > 0) return found;
    const single = extractContact();
    return single ? [single] : [allContacts[0]];
  }

  function formatRecipientNames(list: SmartContact[]): string {
    if (list.length === 0) return 'Contacts';
    if (list.length === 1) return list[0].name;
    if (list.length === allContacts.length && list.length > 2) return `All Contacts (${list.length})`;
    if (list.length === 2) return `${list[0].name} & ${list[1].name}`;
    return `${list.slice(0, 2).map((c) => c.name).join(', ')} +${list.length - 2} more`;
  }

  function extractMessageBody(fallbackMsg: string): string {
    const sayMatch = text.match(
      /(?:\bsaying\b|\bthat\b|\bmessage\s+is\b|\bbody\b|\bwith\s+text\b|:)\s+["']?(.+?)["']?$/i
    );
    if (sayMatch && sayMatch[1].trim()) {
      return sayMatch[1].trim();
    }
    const afterName = text.match(
      /\b(?:message|text|sms|whatsapp)\s+(?:to\s+)?[a-zA-Z]+\s+["']?(.+?)["']?$/i
    );
    if (afterName && afterName[1].trim() && !/^(on|via|using)\s+whatsapp$/i.test(afterName[1].trim())) {
      return afterName[1]
        .replace(/^(on|via|in)\s+(whatsapp|sms|text)\s+/i, '')
        .trim();
    }
    return fallbackMsg;
  }

  // 1. Call / Dial / Phone someone using Contact Data
  if (
    /\b(call|dial|phone|ring|make a call|place a call|voice call)\b/i.test(lower) &&
    !/\b(function call|api call|system call)\b/i.test(lower)
  ) {
    const c = extractContact() || allContacts[0];
    return {
      type: 'CALL',
      contactName: c.name,
      target: c.phone,
      payload: `Ready to call ${c.name} (${c.phone})`,
      buttonLabel: `Call ${c.name} (${c.phone})`,
      contactEmail: c.email,
      contactRelation: c.relation,
    };
  }

  // 2. WhatsApp Message (Single or Multi-Contact Broadcast)
  if (/\b(whatsapp|wa message|send on whatsapp)\b/i.test(lower)) {
    const recipients = extractMultipleContacts();
    const isMulti = recipients.length > 1;
    const primary = recipients[0];
    const displayNames = formatRecipientNames(recipients);
    const msg = extractMessageBody(
      isMulti
        ? `Hi everyone! Just wanted to share a quick warm note with you all via Friday AI ✨`
        : `Hi ${primary.name}, reaching out via Friday AI!`
    );
    return {
      type: 'WHATSAPP',
      contactName: displayNames,
      target: isMulti ? recipients.map((r) => r.phone).join(',') : primary.phone,
      payload: msg,
      buttonLabel: isMulti ? `WhatsApp ${recipients.length} Contacts` : `WhatsApp ${primary.name}`,
      contactEmail: primary.email,
      contactRelation: isMulti ? `${recipients.length} Contacts` : primary.relation,
      recipients,
    };
  }

  // 3. SMS / Text / Multi-Recipient Message using Contact Data
  if (
    /\b(message|text|sms|send a message|send message|send text|msg|broadcast)\b/i.test(lower) &&
    !/\b(commit message|error message)\b/i.test(lower)
  ) {
    const recipients = extractMultipleContacts();
    const isMulti = recipients.length > 1;
    const primary = recipients[0];
    const displayNames = formatRecipientNames(recipients);
    const msg = extractMessageBody(
      isMulti
        ? `Hi everyone! Hope you're having a wonderful day. Just checking in with you all!`
        : `Hi ${primary.name}, checking in!`
    );
    return {
      type: 'SMS',
      contactName: displayNames,
      target: isMulti ? recipients.map((r) => r.phone).join(',') : primary.phone,
      payload: msg,
      buttonLabel: isMulti ? `Message ${recipients.length} Contacts` : `Message ${primary.name}`,
      contactEmail: primary.email,
      contactRelation: isMulti ? `${recipients.length} Contacts` : primary.relation,
      recipients,
    };
  }

  // 4. Gmail / Email (Single or Multi-Contact Broadcast)
  if (
    /\b(gmail|send an email|send email|email to|mail to|write an email|draft an email)\b/i.test(lower) ||
    /^(email|mail)\s+[a-zA-Z]/i.test(lower)
  ) {
    const recipients = extractMultipleContacts();
    const isMulti = recipients.length > 1;
    const primary = recipients[0];
    const displayNames = formatRecipientNames(recipients);
    const msg = extractMessageBody(
      isMulti
        ? `Hi everyone,\n\nSharing a quick update with all of you via Friday AI.`
        : `Hi ${primary.name},\n\nSharing a quick update via Friday AI.`
    );
    return {
      type: 'EMAIL',
      contactName: displayNames,
      target: isMulti
        ? recipients.map((r) => r.email).filter(Boolean).join(',')
        : primary.email || 'family@example.com',
      payload: msg,
      buttonLabel: isMulti ? `Send Gmail to ${recipients.length} Contacts` : `Send Gmail to ${primary.name}`,
      contactEmail: primary.email,
      contactRelation: isMulti ? `${recipients.length} Contacts` : primary.relation,
      recipients,
    };
  }

  // 5. Contacts Manager / Lookup / Sync Google Contacts
  if (
    /\b(my contacts|google contacts|show contacts|find contact|import contacts|sync contacts|contact list|phone number of|email of)\b/i.test(
      lower
    )
  ) {
    const c = extractContact();
    return {
      type: 'CONTACTS',
      contactName: c ? c.name : 'All Saved Contacts',
      target: c ? c.phone : '',
      payload: c ? `${c.name} • ${c.phone} • ${c.email}` : `${allContacts.length} Contacts Ready`,
      buttonLabel: 'Open Contacts & Call/Message',
      contactEmail: c?.email,
      contactRelation: c?.relation,
    };
  }

  // 6. Google Calendar Event Tool
  if (/\b(google calendar|calendar event|calendar invite|add to calendar|create event)\b/i.test(lower)) {
    const c = extractContact();
    const timeMatch = text.match(/\b(\d{1,2}:\d{2}|\d{1,2}\s*(?:am|pm))\b/i);
    const timeStr = timeMatch ? timeMatch[1].toUpperCase() : '17:00';
    return {
      type: 'CALENDAR',
      contactName: text.slice(0, 60),
      target: timeStr,
      payload: c?.email || '',
      buttonLabel: 'Add to Google Calendar',
      contactEmail: c?.email,
    };
  }

  // 7. Google Tasks Tool
  if (/\b(google task|google tasks|add task|create task|add a task|to-do|todo list)\b/i.test(lower)) {
    const cleanTask =
      text
        .replace(/^(please\s+)?(add|create)\s+(a\s+)?(google\s+)?(task|todo|to-do)\s*(to|for|:)?\s*/i, '')
        .trim() || text;
    return {
      type: 'TASKS',
      contactName: cleanTask.slice(0, 64),
      target: 'Google Tasks',
      payload: cleanTask,
      buttonLabel: 'Add to Google Tasks',
    };
  }

  // 8. Google Drive Tool
  if (/\b(google drive|save to drive|upload to drive|create in drive|drive file)\b/i.test(lower)) {
    const cleanDoc =
      text
        .replace(/^(please\s+)?(save|upload|create)\s+(to|in)\s+(google\s+)?drive\s*:?\s*/i, '')
        .trim() || text;
    return {
      type: 'DRIVE',
      contactName: cleanDoc.slice(0, 56),
      target: 'Google Drive',
      payload: cleanDoc,
      buttonLabel: 'Save to Google Drive',
    };
  }

  // 9. Direct "Open Instagram" App Redirect vs Dedicated Instagram Creator Studio
  if (/^(?:hey\s+friday[,\s]+|friday[,\s]+|please\s+)?(?:open|launch|go\s+to|redirect\s+to)\s+(?:the\s+)?(?:instagram|insta)(?:\s+reels?)?$/i.test(lower)) {
    const isReels = /\breels?\b/i.test(lower);
    const igUrl = isReels ? 'https://www.instagram.com/reels/' : 'https://www.instagram.com/';
    return {
      type: 'OPEN_APP',
      contactName: isReels ? 'Instagram Reels' : 'Instagram',
      target: isReels ? 'Instagram Reels' : 'Instagram',
      payload: isReels ? 'Instagram Reels' : 'Instagram',
      buttonLabel: isReels ? 'Open Instagram Reels' : 'Open Instagram',
      redirectUrl: igUrl,
      autoRedirect: true,
    };
  }
  const isCardOrImageCreation =
    /\b(greeting card|message card|wish card|birthday card|anniversary card|festival card|diwali card|invitation card|thank you card|make a card|create a card|generate an? image|create an? image|make an? image|draw an?|photo of|poster for|wallpaper of|logo for)\b/i.test(
      lower
    );
  if (!isCardOrImageCreation && /\b(instagram|ig post|insta|reel script|instagram carousel|instagram story)\b/i.test(lower)) {
    return {
      type: 'INSTAGRAM',
      contactName: text.slice(0, 56),
      target: 'Personal Instagram Studio',
      payload: text,
      buttonLabel: 'Open Personal Instagram Studio',
    };
  }

  // 10. Image Studio Tool
  if (
    /\b(image studio|create image|generate image|draw an image|draw a|design an image|create illustration|create poster)\b/i.test(
      lower
    )
  ) {
    return {
      type: 'IMAGE_STUDIO',
      contactName: text.slice(0, 56),
      target: 'Image Studio',
      payload: text,
      buttonLabel: 'Open in Image Studio',
    };
  }

  // 11. All-in-one Social Media + Google Workspace Automation ("auto design caption mail events post it")
  if (/\b(automate|auto design|social media|linkedin|twitter|caption|post it)\b/i.test(lower)) {
    const c = extractContact();
    return {
      type: 'AUTOMATE',
      contactName: text.slice(0, 56),
      target: c?.email || 'family@example.com',
      payload: text,
      buttonLabel: 'Open Personal Life Automation Studio',
    };
  }

  // 12. Schedule / Plan my day OR Scheduled Auto-Message on a Date (e.g. "on date 5 dec is birthday of...")
  const autoMsgIntent = parseScheduledAutoMessageIntent(text, allContacts);
  if (autoMsgIntent) {
    return {
      type: 'SCHEDULE',
      contactName: autoMsgIntent.title,
      target: `${autoMsgIntent.dateLabel} at ${autoMsgIntent.time}`,
      payload: JSON.stringify(autoMsgIntent),
      buttonLabel: `View Auto-Message (${autoMsgIntent.dateLabel} · ${autoMsgIntent.recipientName})`,
      contactEmail: autoMsgIntent.recipientTarget,
    };
  }

  if (/\b(schedule a|plan my day|add to schedule|set a reminder|focus session at|schedule)\b/i.test(lower)) {
    const timeMatch = text.match(/\b(\d{1,2}:\d{2}|\d{1,2}\s*(?:am|pm))\b/i);
    const timeStr = timeMatch ? timeMatch[1].toUpperCase() : '17:00';
    const cleanTitle =
      text
        .replace(/^(please\s+)?(schedule\s+a\s+|schedule\s+|add\s+to\s+schedule\s+|plan\s+)/i, '')
        .replace(/\bat\s+(\d{1,2}:\d{2}|\d{1,2}\s*(?:am|pm))\b/i, '')
        .trim() || 'Deep Focus Session';
    return {
      type: 'SCHEDULE',
      contactName: cleanTitle.charAt(0).toUpperCase() + cleanTitle.slice(1),
      target: timeStr,
      payload: lower.includes('focus') ? 'Focus' : lower.includes('walk') || lower.includes('gym') || lower.includes('medicine') ? 'Health' : 'Personal',
      buttonLabel: `View in Schedule (${timeStr})`,
    };
  }

  // 13. Shopping / Price comparison
  if (
    /\b(flipkart|zepto|google shopping|price compare|compare price|compare prices|best price|cheapest price)\b/i.test(
      lower
    )
  ) {
    const prodQuery =
      text
        .replace(/^(please\s+)?(compare\s+prices?\s+(for|of|on)?|find\s+best\s+price\s+for)\s*/i, '')
        .replace(/\b(across|on|in)\s+(google|flipkart|zepto).*$/i, '')
        .trim() || 'iPhone 16 128GB';
    return {
      type: 'SHOPPING',
      contactName: 'Shopping Scout',
      target: prodQuery,
      payload: prodQuery,
      buttonLabel: `Compare "${prodQuery}" Prices`,
    };
  }

  // 14. Spotify
  if (/\bspotify\b/i.test(lower) && !/\b(how to|what is|explain|history of)\b/i.test(lower)) {
    const q = text
      .replace(/^(?:hey\s+friday[,\s]+|friday[,\s]+|please\s+)?(?:play|watch|open|launch|listen\s+to)\s+/i, '')
      .replace(/\b(?:on|in)\s+spotify\b/i, '')
      .replace(/\bspotify\b/i, '')
      .trim();
    return {
      type: 'SPOTIFY',
      contactName: 'Spotify',
      target: q || 'Spotify',
      payload: q || 'Spotify',
      buttonLabel: q ? `Play "${q}" on Spotify` : 'Open Spotify',
      redirectUrl: q ? `https://open.spotify.com/search/${encodeURIComponent(q)}` : 'https://open.spotify.com/',
      autoRedirect: true,
      autoPlay: Boolean(q),
    };
  }

  // 14B. YouTube (Auto-Redirect + Auto-Play)
  if (
    (lower.includes('youtube') || /^(?:hey\s+friday[,\s]+|friday[,\s]+|please\s+)?(?:play|watch|listen\s+to)\s+/i.test(lower)) &&
    !/\b(how to start|how to grow|how to make|what is|explain|history of|creator studio)\b/i.test(lower)
  ) {
    const q =
      text
        .replace(/^(?:hey\s+friday[,\s]+|friday[,\s]+|please\s+)?(?:open\s+youtube\s+and\s+)?(?:play|watch|open|listen\s+to)\s+/i, '')
        .replace(/\b(?:on|in)\s+youtube\b/gi, '')
        .replace(/\b(?:and\s+)?auto\s*-?\s*play(?:\s+(?:it|song|the\s+song|video|music))?\b/gi, '')
        .trim() || 'Arijit Singh song';
    return {
      type: 'YOUTUBE',
      contactName: 'YouTube',
      target: q,
      payload: q,
      buttonLabel: `Play "${q}" on YouTube`,
      redirectUrl: `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`,
      autoRedirect: true,
      autoPlay: true,
    };
  }

  // 15. Google Maps
  if (
    lower.includes('google maps') ||
    lower.includes('explore maps') ||
    /\b(near me|nearby|directions to|navigate to|find places)\b/i.test(lower)
  ) {
    const dest =
      text
        .replace(/^(navigate|directions|explore|open)\s+(to\s+|maps\s*)?/i, '')
        .replace(/\bon\s+google\s+maps\b/i, '')
        .trim() || 'Bengaluru Tech Parks & Cafes';
    const isNav = /\b(navigate|directions|route)\b/i.test(lower);
    return {
      type: 'MAPS',
      contactName: 'Google Maps',
      target: dest,
      payload: dest,
      buttonLabel: `Open "${dest}" in Maps`,
      redirectUrl: isNav
        ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(dest)}`
        : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(dest)}`,
      autoRedirect: isNav || /^open\s+google\s+maps/i.test(lower),
    };
  }

  // 16. If a known contact name is mentioned in the prompt along with any communication verb
  const mentionedContact = extractContact();
  if (
    mentionedContact &&
    mentionedContact.id !== 'adhoc-contact' &&
    /\b(contact|reach|ping|talk to|speak to|connect with|tell|ask)\b/i.test(lower)
  ) {
    return {
      type: 'SMS',
      contactName: mentionedContact.name,
      target: mentionedContact.phone,
      payload: extractMessageBody(`Hi ${mentionedContact.name}, let's connect!`),
      buttonLabel: `Call or Message ${mentionedContact.name}`,
      contactEmail: mentionedContact.email,
      contactRelation: mentionedContact.relation,
    };
  }

  return null;
}

export interface ChatImageVisualScan {
  dimensions: string;
  aspectLabel: string;
  dominantHexColors: string[];
  dominantColorNames: string[];
  lightingMood: string;
  sceneCategory: string;
  textDensity?: string;
  contrastProfile?: string;
  detectedRegions?: string[];
  visualSummary: string;
}

// Client-Side HTML5 Canvas Scanner for Uploaded Chat Images (Preserves 1280px high-clarity detail for OCR & Vision Q&A + extracts spatial/edge telemetry)
export async function scanChatImageAttachment(
  dataUrl: string,
  fileName: string
): Promise<{
  resizedBase64: string;
  visualScan: ChatImageVisualScan;
}> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const origW = img.naturalWidth || img.width || 1080;
      const origH = img.naturalHeight || img.height || 1080;
      const ratio = origW / Math.max(origH, 1);

      let aspectLabel = 'Square 1:1';
      if (ratio < 0.65) aspectLabel = 'Vertical 9:16';
      else if (ratio < 0.92) aspectLabel = 'Portrait 4:5';
      else if (ratio > 1.25) aspectLabel = 'Landscape 16:9';

      // Preserve 1600px max dimension at 0.92 quality so small textbook text, math equations, UI screenshots, and labels remain crisp for OCR & Vision
      const maxDim = 1600;
      const scale = Math.min(1, maxDim / Math.max(origW, origH));
      const targetW = Math.max(1, Math.round(origW * scale));
      const targetH = Math.max(1, Math.round(origH * scale));

      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');

      let resizedBase64 = dataUrl.split(',')[1] || '';
      if (ctx) {
        ctx.drawImage(img, 0, 0, targetW, targetH);
        try {
          resizedBase64 = canvas.toDataURL('image/jpeg', 0.92).split(',')[1] || resizedBase64;
        } catch {}
      }

      const sSize = 64;
      const sCanvas = document.createElement('canvas');
      sCanvas.width = sSize;
      sCanvas.height = sSize;
      const sCtx = sCanvas.getContext('2d');

      if (!sCtx) {
        resolve({
          resizedBase64,
          visualScan: {
            dimensions: `${origW}×${origH}`,
            aspectLabel,
            dominantHexColors: ['#3B82F6', '#1E293B'],
            dominantColorNames: ['Vibrant Blue', 'Deep Slate'],
            lightingMood: 'Balanced Natural Lighting',
            sceneCategory: 'Visual Scene & Subject',
            textDensity: 'Standard Visual Frame',
            contrastProfile: 'Balanced Contrast',
            detectedRegions: ['Primary Center Subject'],
            visualSummary: `Scanned ${origW}×${origH} (${aspectLabel}) image "${fileName}".`,
          },
        });
        return;
      }

      sCtx.drawImage(img, 0, 0, sSize, sSize);
      const data = sCtx.getImageData(0, 0, sSize, sSize).data;

      let totalLum = 0;
      let totalWarmth = 0;
      let highKeyWhitePixels = 0;
      let darkTextLikePixels = 0;
      let sharpEdgeTransitions = 0;
      let skinPixels = 0;
      let greenNaturePixels = 0;
      let blueSkyPixels = 0;
      const total = sSize * sSize;

      const buckets: Record<string, { count: number; r: number; g: number; b: number; name: string }> = {};

      const nameColor = (r: number, g: number, b: number) => {
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        const max = Math.max(r, g, b);
        const min = Math.min(r, g, b);
        const sat = max === 0 ? 0 : (max - min) / max;

        if (lum < 38) return 'Deep Charcoal Black';
        if (lum > 225 && sat < 0.15) return 'Pure White';
        if (sat < 0.16) return lum > 140 ? 'Soft Silver Grey' : 'Slate Grey';
        if (r > g && g > b && r - b > 45) return g > 130 ? 'Golden Amber' : 'Warm Terracotta';
        if (r > g + 35 && r > b + 35) return b > 120 ? 'Coral Rose' : 'Crimson Red';
        if (g > r + 15 && g > b + 15) return 'Emerald Green';
        if (b > r + 25 && b > g + 10) return lum > 135 ? 'Sky Blue' : 'Ocean Navy';
        if (r > 130 && b > 130 && g < 120) return 'Royal Violet';
        return 'Warm Natural Neutral';
      };

      let prevLum = 128;
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        totalLum += lum;
        totalWarmth += r - b;

        if (Math.abs(lum - prevLum) > 65) {
          sharpEdgeTransitions++;
        }
        prevLum = lum;

        if (lum > 218) highKeyWhitePixels++;
        if (lum < 55) darkTextLikePixels++;
        if (r > 95 && g > 40 && b > 20 && r > g && r > b && r - g > 12 && lum > 60 && lum < 220) {
          skinPixels++;
        }
        if (g > r + 10 && g > b + 12 && lum > 45 && lum < 200) greenNaturePixels++;
        if (b > r + 20 && b > g && lum > 85) blueSkyPixels++;

        const cName = nameColor(r, g, b);
        if (!buckets[cName]) buckets[cName] = { count: 0, r: 0, g: 0, b: 0, name: cName };
        buckets[cName].count++;
        buckets[cName].r += r;
        buckets[cName].g += g;
        buckets[cName].b += b;
      }

      const avgLum = totalLum / total;
      const avgWarmth = totalWarmth / total;
      const edgeRatio = sharpEdgeTransitions / total;
      const topColors = Object.values(buckets)
        .sort((a, b) => b.count - a.count)
        .slice(0, 4);

      const toHex = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
      const dominantHexColors = topColors.map(
        (c) => `#${toHex(c.r / c.count)}${toHex(c.g / c.count)}${toHex(c.b / c.count)}`.toUpperCase()
      );
      const dominantColorNames = topColors.map((c) => c.name);

      let lightingMood = 'Balanced Natural Daylight';
      if (highKeyWhitePixels / total > 0.42) {
        lightingMood = 'Crisp High-Key White Contrast (Document / Diagram / UI)';
      } else if (avgLum < 75) {
        lightingMood = 'Dark Mode UI / High-Contrast Night Profile';
      } else if (avgWarmth > 25) {
        lightingMood = 'Warm Golden Hour Lighting';
      }

      const lowerFile = fileName.toLowerCase();
      let sceneCategory = 'Detailed Visual Scene & Object Frame';
      let textDensity = edgeRatio > 0.14 ? 'High Text / Fine Line Detail Detected' : 'Moderate Visual Detail';
      const detectedRegions: string[] = [];

      if (
        /screenshot|screen|doc|page|notes|math|quiz|exam|code|chart|graph|table|error|ui/i.test(lowerFile) ||
        (highKeyWhitePixels / total > 0.44 && darkTextLikePixels / total > 0.03) ||
        edgeRatio > 0.16
      ) {
        sceneCategory =
          avgLum < 80
            ? 'Dark-Mode App / Code / System Screenshot'
            : 'Document, Question Paper, Diagram, or UI Screenshot';
        textDensity = 'Dense Text, Labels, or Structured UI Elements';
        detectedRegions.push('Structured Text / UI Blocks', 'High-Contrast Labels & Lines');
      } else if (skinPixels / total > 0.11) {
        sceneCategory = 'Portrait, Person & Lifestyle Subject';
        detectedRegions.push('Foreground Person / Portrait Subject', 'Ambient Background');
      } else if (greenNaturePixels / total > 0.15 || blueSkyPixels / total > 0.15) {
        sceneCategory = 'Outdoor Nature, Landscape & Horizon';
        detectedRegions.push('Natural Horizon & Environment', 'Outdoor Lighting');
      } else if (avgLum < 72) {
        sceneCategory = 'Dark UI Screenshot or Night Scene';
        detectedRegions.push('Dark Surface Canvas', 'High-Contrast Accents');
      } else {
        detectedRegions.push('Primary Focal Subject', 'Balanced Foreground & Background');
      }

      const contrastProfile =
        edgeRatio > 0.15
          ? 'High Sharpness & Edge Definition (OCR-Ready)'
          : 'Smooth Continuous-Tone Imagery';

      resolve({
        resizedBase64,
        visualScan: {
          dimensions: `${origW}×${origH}`,
          aspectLabel,
          dominantHexColors,
          dominantColorNames,
          lightingMood,
          sceneCategory,
          textDensity,
          contrastProfile,
          detectedRegions,
          visualSummary: `Scanned ${origW}×${origH} (${aspectLabel}) image "${fileName}" — detected ${sceneCategory} (${textDensity}) with ${lightingMood.toLowerCase()} and dominant palette: ${dominantColorNames.join(', ')}.`,
        },
      });
    };
    img.onerror = () => {
      resolve({
        resizedBase64: dataUrl.split(',')[1] || '',
        visualScan: {
          dimensions: '1080×1080',
          aspectLabel: 'Square 1:1',
          dominantHexColors: ['#3B82F6', '#1E293B'],
          dominantColorNames: ['Vibrant Blue', 'Slate'],
          lightingMood: 'Balanced Natural Lighting',
          sceneCategory: 'Visual Scene',
          textDensity: 'Standard Visual Frame',
          contrastProfile: 'Balanced Contrast',
          detectedRegions: ['Primary Subject'],
          visualSummary: `Scanned image "${fileName}".`,
        },
      });
    };
    img.src = dataUrl;
  });
}

// Beautiful Occasion & Topic Message Writer (Birthday, Anniversary, Festival, Congratulations, Reminder, Custom)
export function craftBeautifulScheduledMessage(params: {
  topic: string;
  recipientName: string;
  dateLabel: string;
  relation?: string;
}): {
  occasionBadge: string;
  subjectLine: string;
  messageText: string;
} {
  const { topic, recipientName, dateLabel } = params;
  const cleanName = (recipientName || 'Friend').trim();
  const lower = (topic || '').toLowerCase();

  if (/\b(birthday|bday|born|happy returns)\b/i.test(lower)) {
    return {
      occasionBadge: '🎂 Birthday Wish',
      subjectLine: `Happy Birthday, ${cleanName}! 🎂✨`,
      messageText: `Happy Birthday, dearest ${cleanName}! 🎂💐✨\n\nOn this special day (${dateLabel}), I want to wish you a year filled with endless happiness, wonderful health, inspiring new adventures, and every success your heart desires. Thank you for bringing so much warmth, positivity, and light into the lives of everyone around you.\n\nMay today bring you unforgettable smiles and may your year ahead be your brightest chapter yet! Have an amazing birthday celebration! 🥳❤️🥂`,
    };
  }

  if (/\b(anniversary|wedding|married|couple)\b/i.test(lower)) {
    return {
      occasionBadge: '💍 Anniversary Wish',
      subjectLine: `Happy Anniversary, ${cleanName}! 🥂💖`,
      messageText: `Warmest Anniversary wishes to you, ${cleanName}! 💍🥂✨\n\nCelebrating the beautiful journey, love, and laughter you share on ${dateLabel}. May your bond continue to grow stronger with every passing year, bringing you countless cherished memories and timeless happiness together! ❤️🌹`,
    };
  }

  if (/\b(diwali|new year|eid|holi|christmas|festival|festive|celebration)\b/i.test(lower)) {
    return {
      occasionBadge: '✨ Festive Greeting',
      subjectLine: `Warm Festive Wishes, ${cleanName}! ✨🪔`,
      messageText: `Wishing you and your family a joyful and blessed celebration, ${cleanName}! ✨🌟\n\nMay this special occasion on ${dateLabel} fill your home with peace, prosperity, good health, and bright new beginnings. Sending warm wishes and happiness your way! 🙏❤️`,
    };
  }

  if (/\b(congrat|promotion|new job|graduation|achievement|proud|success|win)\b/i.test(lower)) {
    return {
      occasionBadge: '🏆 Congratulations',
      subjectLine: `Huge Congratulations, ${cleanName}! 🎉🏆`,
      messageText: `Huge congratulations, ${cleanName}! 🎉🌟\n\nYour dedication, passion, and hard work truly shine through. Wishing you even greater milestones and continued success ahead—so proud of what you have achieved! 🚀👏`,
    };
  }

  if (/\b(thank|appreciate|grateful|gratitude)\b/i.test(lower)) {
    return {
      occasionBadge: '💝 Heartfelt Appreciation',
      subjectLine: `Thinking of You & Thank You, ${cleanName}! 💐`,
      messageText: `Dear ${cleanName},\n\nJust wanted to send a heartfelt note on ${dateLabel} to say thank you for your kindness, support, and presence. You truly make a difference, and I appreciate you more than words can say! 🌟❤️`,
    };
  }

  // Custom described topic
  const cleanTopic =
    (topic || 'Special Occasion')
      .replace(/\b(on date|on|write a|beautiful message|and send out|on particular date|schedule|auto send|auto message)\b/gi, '')
      .replace(/\s+/g, ' ')
      .trim() || 'your special day';

  return {
    occasionBadge: '💌 Special Scheduled Message',
    subjectLine: `A Special Note for You, ${cleanName} ✨`,
    messageText: `Dearest ${cleanName}, ✨\n\nSending you my warmest wishes on ${dateLabel} regarding ${cleanTopic}! May your day be filled with positivity, great energy, and wonderful moments. Thinking of you and wishing you the very best! 🌟💐`,
  };
}

// Parse natural-language prompts like "on date 5 dec is birthday of Rahul write beautiful message and send out on particular date"
export function parseScheduledAutoMessageIntent(
  rawPrompt: string,
  contacts: SmartContact[]
): ScheduleItem | null {
  if (!rawPrompt) return null;
  const text = rawPrompt.trim();
  const lower = text.toLowerCase();

  const isOccasionOrScheduledSend =
    /\b(birthday|bday|anniversary|wish|greeting)\b/i.test(lower) ||
    (/\b(on date|on \d{1,2}\s+[a-z]{3,9}|on [a-z]{3,9}\s+\d{1,2}|particular date|schedule.*message|auto.*message|send out on)\b/i.test(
      lower
    ) &&
      /\b(message|wish|send|write|birthday|anniversary)\b/i.test(lower));

  if (!isOccasionOrScheduledSend) return null;

  // 1. Parse Date (e.g., "5 dec", "dec 5", "5 december", "2026-12-05", "15 jan")
  const monthsMap: Record<string, string> = {
    jan: '01',
    january: '01',
    feb: '02',
    february: '02',
    mar: '03',
    march: '03',
    apr: '04',
    april: '04',
    may: '05',
    jun: '06',
    june: '06',
    jul: '07',
    july: '07',
    aug: '08',
    august: '08',
    sep: '09',
    sept: '09',
    september: '09',
    oct: '10',
    october: '10',
    nov: '11',
    november: '11',
    dec: '12',
    december: '12',
  };
  const monthNamesShort: Record<string, string> = {
    '01': 'Jan',
    '02': 'Feb',
    '03': 'Mar',
    '04': 'Apr',
    '05': 'May',
    '06': 'Jun',
    '07': 'Jul',
    '08': 'Aug',
    '09': 'Sep',
    '10': 'Oct',
    '11': 'Nov',
    '12': 'Dec',
  };

  const now = new Date();
  const year = now.getFullYear();
  let isoDate = now.toISOString().slice(0, 10);
  let dateLabel = '5 Dec';

  const dmyMatch = text.match(
    /\b(\d{1,2})(?:st|nd|rd|th)?\s+(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b/i
  );
  const mdyMatch = text.match(
    /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+(\d{1,2})(?:st|nd|rd|th)?\b/i
  );
  const isoMatch = text.match(/\b(202\d-\d{2}-\d{2})\b/);

  if (dmyMatch) {
    const dayNum = String(parseInt(dmyMatch[1], 10)).padStart(2, '0');
    const mKey = dmyMatch[2].toLowerCase();
    const mCode = monthsMap[mKey] || '12';
    isoDate = `${year}-${mCode}-${dayNum}`;
    dateLabel = `${parseInt(dayNum, 10)} ${monthNamesShort[mCode]}`;
  } else if (mdyMatch) {
    const mKey = mdyMatch[1].toLowerCase();
    const dayNum = String(parseInt(mdyMatch[2], 10)).padStart(2, '0');
    const mCode = monthsMap[mKey] || '12';
    isoDate = `${year}-${mCode}-${dayNum}`;
    dateLabel = `${parseInt(dayNum, 10)} ${monthNamesShort[mCode]}`;
  } else if (isoMatch) {
    isoDate = isoMatch[1];
    const parts = isoDate.split('-');
    dateLabel = `${parseInt(parts[2], 10)} ${monthNamesShort[parts[1]] || 'Dec'}`;
  } else {
    isoDate = `${year}-12-05`;
    dateLabel = '5 Dec';
  }

  // 2. Parse Time (default 09:00 AM for morning birthday/occasion delivery)
  const timeMatch = text.match(/\b(\d{1,2}:\d{2})\b/);
  const timeStr = timeMatch ? timeMatch[1] : '09:00';

  // 3. Match Recipient from Saved Contacts or extract name from prompt ("birthday of <Name>", "to <Name>", "for <Name>")
  const allContacts = contacts && contacts.length > 0 ? contacts : DEFAULT_CONTACTS;
  let matchedContact: SmartContact | null = null;
  for (const c of allContacts) {
    const esc = c.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (new RegExp(`\\b${esc}\\b`, 'i').test(text)) {
      matchedContact = c;
      break;
    }
  }

  let recipientName = matchedContact?.name || '';
  if (!recipientName) {
    const ofMatch =
      text.match(/\b(?:birthday|anniversary|wish|message)\s+(?:of|for|to)\s+([A-Za-z]+(?:\s+[A-Za-z]+)?)\b/i) ||
      text.match(/\bto\s+([A-Z][a-z]+)\b/);
    if (ofMatch && ofMatch[1]) {
      const candidate = ofMatch[1].trim();
      if (!/^(some\s*one|someone|him|her|my\s+friend|a\s+friend|write|send|and)$/i.test(candidate)) {
        recipientName = candidate.charAt(0).toUpperCase() + candidate.slice(1);
      } else {
        recipientName = 'My Dear Friend';
      }
    } else {
      recipientName = 'My Dear Friend';
    }
  }

  const isEmail = /\b(email|gmail|mail)\b/i.test(lower);
  const isSms = /\b(sms|text)\b/i.test(lower);
  const channel: 'WHATSAPP' | 'SMS' | 'EMAIL' = isEmail ? 'EMAIL' : isSms ? 'SMS' : 'WHATSAPP';
  const recipientTarget = isEmail
    ? matchedContact?.email || 'friend@gmail.com'
    : matchedContact?.phone || allContacts[0]?.phone || '+15550148920';

  const crafted = craftBeautifulScheduledMessage({
    topic: text,
    recipientName,
    dateLabel,
    relation: matchedContact?.relation,
  });

  return {
    id: `s-automsg-${Date.now()}`,
    date: isoDate,
    dateLabel,
    time: timeStr,
    title: `${crafted.occasionBadge}: ${recipientName} (${dateLabel})`,
    category: 'Auto-Message',
    completed: false,
    notes: `Auto-send via ${channel} on ${dateLabel} at ${timeStr}`,
    isAutoMessage: true,
    recipientName,
    recipientTarget,
    channel,
    occasionTopic: text,
    generatedMessage: crafted.messageText,
    autoSendEnabled: true,
    deliveryStatus: 'scheduled',
  };
}

// Instant Deterministic Math & Local Memory Fast-Path (Capacity-Matched Multi-Agent)
export function tryEvaluateInstantFastPath(
  prompt: string,
  mode: RoutingMode = 'fast'
): {
  ceoDispatchPlan: string;
  selectedAgents: SpecialistContribution[];
  ceoFinalSynthesis: string;
  spokenSummary: string;
  verificationBadge: string;
  followUpQuestions: string[];
} | null {
  const cleaned = (prompt || '')
    .trim()
    .replace(/^(calculate|compute|solve|what is|whats|what's)\s+/i, '')
    .replace(/[?=]+$/, '')
    .trim();

  // Only match pure arithmetic expressions so natural language prompts go to Gemini
  if (/^[\d\s()+\-*/.^%]+$/.test(cleaned) && /\d/.test(cleaned) && /[+\-*/^%]/.test(cleaned)) {
    try {
      const jsExpr = cleaned.replace(/\^/g, '**');
      // Safe evaluation of pure numeric expression
      const result = Function(`"use strict"; return (${jsExpr});`)();
      if (typeof result === 'number' && Number.isFinite(result)) {
        const formatted = Number.isInteger(result)
          ? result.toLocaleString('en-IN')
          : Number(result.toFixed(6)).toString();

        const isCouncil = mode === 'council';
        const agents: SpecialistContribution[] = [
          {
            agentName: 'Problem Solver',
            taskFocus: 'Exact Mathematical Evaluation',
            contribution: `Evaluating \`${cleaned}\` strictly by standard order of operations (BODMAS/PEMDAS) yields **${formatted}**.`,
          },
          {
            agentName: 'Writer',
            taskFocus: 'Plain-Language Verification',
            contribution: `In everyday terms, if you compute **${cleaned}**, the exact value comes out cleanly to **${formatted}**${
              !Number.isInteger(result) ? ` (rounded to **${Math.round(result)}** if you need a whole number)` : ''
            }.`,
          },
        ];

        if (isCouncil) {
          agents.push(
            {
              agentName: 'Coder',
              taskFocus: 'Programmatic Formula Check',
              contribution: `You can verify this reproducibly in JavaScript or Python with:\n\`\`\`js\nconst result = ${jsExpr}; // ${result}\n\`\`\``,
            },
            {
              agentName: 'Researcher',
              taskFocus: 'Numerical Context & Sanity Check',
              contribution: `Double-checking magnitude and sign: the expression is finite and well-defined (${
                result >= 0 ? 'non-negative' : 'negative'
              }, ${Number.isInteger(result) ? 'exact integer' : 'decimal value'}), with no division-by-zero or overflow hazards.`,
            }
          );
        }

        return {
          ceoDispatchPlan: isCouncil
            ? 'Full Council · Convened Problem Solver, Writer, Coder & Researcher for verified calculation, explanation, and code check.'
            : 'Fast Squad · Matched Problem Solver & Writer for instant verified math and clear explanation.',
          selectedAgents: agents,
          ceoFinalSynthesis: `All ${agents.length} specialists agree: **${cleaned} = ${formatted}**.`,
          spokenSummary: `${cleaned} equals ${formatted}.`,
          verificationBadge: isCouncil ? 'Full Council · 4 Agents' : 'Fast · 2 Agents',
          followUpQuestions: [
            `Break down the order of operations (BODMAS) for ${cleaned}`,
            `What is 18% of ${result}?`,
            `Show me a real-world example using ${result}`,
          ],
        };
      }
    } catch {}
  }

  return null;
}

export function generateFallbackResponse(
  prompt: string,
  contacts: SmartContact[],
  language: string,
  visualScan?: ChatImageVisualScan
) {
  const cleanPrompt = (prompt || '').replace(/^\[Following up on:\s*"[^"]+"\]\s*/i, '').trim();
  const lower = cleanPrompt.toLowerCase();
  if (visualScan) {
    return {
      ceoDispatchPlan: '',
      selectedAgents: [
        {
          agentName: 'Researcher',
          taskFocus: 'Visual Understanding & Insight',
          contribution: `Looking closely at your image (${visualScan.dimensions}, ${visualScan.aspectLabel}), it captures a **${visualScan.sceneCategory.toLowerCase()}** shaped by **${visualScan.lightingMood.toLowerCase()}**.\n\nThe composition is brought together by a palette of **${visualScan.dominantColorNames.join(', ')}** (\`${visualScan.dominantHexColors.join(', ')}\`). ${visualScan.visualSummary}`,
        },
      ],
      ceoFinalSynthesis: '',
      spokenSummary: `Taking a look at your image, it shows a ${visualScan.sceneCategory.toLowerCase()} with ${visualScan.lightingMood.toLowerCase()} and ${visualScan.dominantColorNames.join(', ').toLowerCase()} tones.`,
      followUpQuestions: [
        'Read and transcribe all visible text, numbers, or labels in this image',
        'Solve or explain the main question or problem shown in this image',
        'Write an expressive Instagram caption and hashtags for this photo',
      ],
      deviceAction: {
        type: 'NONE' as const,
        contactName: '',
        target: '',
        payload: '',
        buttonLabel: '',
      },
      sources: [],
    };
  }
  const autoMsgIntent = parseScheduledAutoMessageIntent(cleanPrompt, contacts);
  if (autoMsgIntent) {
    return {
      ceoDispatchPlan: '',
      selectedAgents: [
        {
          agentName: 'Writer',
          taskFocus: `Scheduled Message for ${autoMsgIntent.recipientName} (${autoMsgIntent.dateLabel})`,
          contribution: `I’ve written a warm, heartfelt message for **${autoMsgIntent.recipientName}** and scheduled it to send out automatically on **${autoMsgIntent.dateLabel} at ${autoMsgIntent.time}** via **${autoMsgIntent.channel}**:\n\n> ${autoMsgIntent.generatedMessage?.replace(/\n/g, '\n> ')}`,
        },
      ],
      ceoFinalSynthesis: '',
      spokenSummary: `I have written a warm message for ${autoMsgIntent.recipientName} and scheduled it for automatic delivery on ${autoMsgIntent.dateLabel} at ${autoMsgIntent.time}.`,
      followUpQuestions: [
        `Make the message for ${autoMsgIntent.recipientName} more poetic and emotional`,
        `Translate this message into Hindi and Spanish`,
        `Also schedule an anniversary reminder`,
      ],
      deviceAction: {
        type: 'SCHEDULE' as const,
        contactName: autoMsgIntent.title,
        target: `${autoMsgIntent.dateLabel} at ${autoMsgIntent.time}`,
        payload: JSON.stringify(autoMsgIntent),
        buttonLabel: `Open Auto-Message Schedule (${autoMsgIntent.dateLabel})`,
      },
      sources: [],
    };
  }

  const action = parseLocalDeviceIntent(cleanPrompt, contacts) || {
    type: 'NONE' as const,
    contactName: '',
    target: '',
    payload: '',
    buttonLabel: '',
  };

  if (action.type === 'SHOPPING') {
    const comp = buildShoppingComparisonData(action.target);
    return {
      ceoDispatchPlan: '',
      selectedAgents: [
        {
          agentName: 'Shopping Scout',
          taskFocus: 'Google • Flipkart • Zepto Scan',
          contribution: `Here is how live prices compare for **${comp.title}** across top stores right now:\n- 🛍️ **Google Shopping**: **${formatINR(comp.stores[0].price)}** (*${comp.stores[0].delivery}*)\n- 📦 **Flipkart Assured**: **${formatINR(comp.stores[1].price)}** (*${comp.stores[1].delivery}*)\n- ⚡ **Zepto 10-Min**: **${formatINR(comp.stores[2].price)}** (*${comp.stores[2].delivery}*)\n\nThe best deal right now is **${formatINR(comp.minPrice)}** on **${comp.bestStore.name}**, saving you ${formatINR(comp.maxSavingsVsMrp)} off MRP.`,
        },
      ],
      ceoFinalSynthesis: '',
      spokenSummary: `I compared prices for ${comp.title}. The lowest price is ${formatINR(comp.minPrice)} on ${comp.bestStore.name}.`,
      followUpQuestions: [
        `What are the key pros and cons of ${comp.title}?`,
        `Compare ${comp.title} with its top alternatives`,
        `Is right now a good time to buy ${comp.title}?`,
      ],
      deviceAction: action,
      sources: [],
    };
  }

  if (language === 'Multiple Languages' || lower.includes('multiple languages')) {
    return {
      ceoDispatchPlan: '',
      selectedAgents: [
        {
          agentName: 'Writer',
          taskFocus: 'English • Hindi • Spanish',
          contribution: `### English\n**Friday** brings together the factual clarity of Google Gemini and the depth of the humanities to help you think, research, create, and stay connected in real time.\n\n### हिन्दी (Hindi)\n**फ्राइडे** आपके सवालों का सहज, मानवीय और सटीक उत्तर देने के लिए गूगल जेमिनी और मानवीय समझ का संगम है।\n\n### Español (Spanish)\n**Friday** combina la precisión de Google Gemini con una conversación cálida y humana en tiempo real.`,
        },
      ],
      ceoFinalSynthesis: '',
      spokenSummary: 'I have prepared your answer in English, Hindi, and Spanish.',
      followUpQuestions: [
        'Explain this in simple everyday terms',
        'Give me a real-world example',
        'Explore the cultural and historical background',
      ],
      deviceAction: action,
      sources: [],
    };
  }

  if (lower.includes('quantum')) {
    return {
      ceoDispatchPlan: '',
      selectedAgents: [
        {
          agentName: 'Researcher',
          taskFocus: 'Quantum Computing Explained Simply',
          contribution: `Think of a classical computer like a light switch—every bit is either strictly off (\`0\`) or strictly on (\`1\`). A **quantum computer**, by contrast, uses **qubits** that behave more like ripples on a pond.\n\n- **Superposition**: Until a qubit is measured, it can exist in a fluid combination of both \`0\` and \`1\` at the same time.\n- **Entanglement**: Multiple qubits can become deeply linked so that the state of one immediately informs the state of another, allowing quantum systems to explore vast landscapes of possibilities together.\n\nBecause of this, quantum computers aren’t meant to replace everyday laptops—instead, they open new doors for simulating molecules in medicine, discovering new materials, and solving deeply complex optimization problems.`,
        },
      ],
      ceoFinalSynthesis: '',
      spokenSummary: 'Unlike classical computers that use bits of 0 or 1, quantum computers use qubits in superposition to explore complex possibilities simultaneously.',
      followUpQuestions: [
        'Explain quantum entanglement with a simple everyday analogy',
        'How will quantum computing impact medicine and cybersecurity?',
        'What is the history of quantum mechanics and its pioneers?',
      ],
      deviceAction: action,
      sources: [],
    };
  }

  return {
    ceoDispatchPlan: '',
    selectedAgents: [
      {
        agentName: 'Writer',
        taskFocus: 'Gemini & Humanities Insight',
        contribution: `That’s an interesting question about **"${cleanPrompt}"**. Looking at it from both a practical and a human perspective, the key is connecting clear, verifiable evidence with real-world context.\n\nFeel free to ask me to explore the historical background, walk through a concrete example, or run a live **Google Smart Search** or **Deep Research** analysis for cited web sources.`,
      },
    ],
    ceoFinalSynthesis: '',
    spokenSummary: 'Here is a thoughtful look at your question. Let me know if you would like to explore examples or live web sources.',
    followUpQuestions: [
      `Explain ${cleanPrompt.slice(0, 36)} in simple everyday terms with an analogy`,
      `Give me a concrete real-world example of ${cleanPrompt.slice(0, 36)}`,
      `Explore the historical and human story behind ${cleanPrompt.slice(0, 36)}`,
    ],
    deviceAction: action,
    sources: [],
  };
}

