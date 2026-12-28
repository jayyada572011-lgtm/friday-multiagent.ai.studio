import { and, asc, desc, eq, inArray, or } from 'drizzle-orm';
import { db } from './index.ts';
import {
  activityLogs,
  backgroundTasks,
  chatMessages,
  chatThreads,
  contacts,
  memories,
  scheduledJobs,
  studioState,
  users,
  userSettings,
} from './schema.ts';

export async function findUserByEmailOrUid(email: string, uid?: string) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanUid = String(uid || '').trim();
  const conditions = [];
  if (cleanEmail) conditions.push(eq(users.email, cleanEmail));
  if (cleanUid) conditions.push(eq(users.uid, cleanUid));
  if (conditions.length === 0) return null;
  const rows = await db
    .select()
    .from(users)
    .where(conditions.length === 1 ? conditions[0] : or(...conditions))
    .limit(1);
  return rows[0] ?? null;
}

export async function getOrCreateUser(params: {
  uid: string;
  email: string;
  displayName?: string;
  photoUrl?: string | null;
}) {
  try {
    const existingRows = await db
      .select()
      .from(users)
      .where(eq(users.uid, params.uid))
      .limit(1);
    const existing = existingRows[0];
    const nextEmail = params.email?.trim() || existing?.email || '';
    const nextName = params.displayName?.trim() || existing?.displayName || '';
    const nextPhoto = params.photoUrl ?? existing?.photoUrl ?? null;

    if (existing) {
      if (
        existing.email === nextEmail &&
        existing.displayName === nextName &&
        existing.photoUrl === nextPhoto
      ) {
        return existing;
      }
      const [updated] = await db
        .update(users)
        .set({
          email: nextEmail,
          displayName: nextName,
          photoUrl: nextPhoto,
          updatedAt: new Date(),
        })
        .where(eq(users.id, existing.id))
        .returning();
      return updated;
    }

    const [row] = await db
      .insert(users)
      .values({
        uid: params.uid,
        email: nextEmail,
        displayName: nextName,
        photoUrl: nextPhoto,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: nextEmail,
          displayName: nextName,
          photoUrl: nextPhoto,
          updatedAt: new Date(),
        },
      })
      .returning();
    return row;
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('Unable to sync user profile right now. Please try again.', { cause: error });
  }
}

export async function adoptDirectWorkspaceData(targetUserId: number): Promise<void> {
  try {
    const directRows = await db
      .select()
      .from(users)
      .where(eq(users.uid, 'google-workspace-direct'))
      .limit(1);
    const directUser = directRows[0];
    if (!directUser || directUser.id === targetUserId) return;

    const targetThreads = await db
      .select({ id: chatThreads.id })
      .from(chatThreads)
      .where(eq(chatThreads.userId, targetUserId))
      .limit(1);
    const targetContacts = await db
      .select({ id: contacts.id })
      .from(contacts)
      .where(eq(contacts.userId, targetUserId))
      .limit(1);
    const targetMemories = await db
      .select({ id: memories.id })
      .from(memories)
      .where(eq(memories.userId, targetUserId))
      .limit(1);

    // Only adopt when the newly linked email account is empty so we never overwrite another account's data
    if (targetThreads.length > 0 || targetContacts.length > 0 || targetMemories.length > 0) {
      return;
    }

    await db.transaction(async (tx) => {
      await tx
        .update(chatThreads)
        .set({ userId: targetUserId })
        .where(eq(chatThreads.userId, directUser.id));
      await tx
        .update(chatMessages)
        .set({ userId: targetUserId })
        .where(eq(chatMessages.userId, directUser.id));
      await tx
        .update(contacts)
        .set({ userId: targetUserId })
        .where(eq(contacts.userId, directUser.id));
      await tx
        .update(memories)
        .set({ userId: targetUserId })
        .where(eq(memories.userId, directUser.id));
      await tx
        .update(scheduledJobs)
        .set({ userId: targetUserId })
        .where(eq(scheduledJobs.userId, directUser.id));
      await tx
        .update(studioState)
        .set({ userId: targetUserId })
        .where(eq(studioState.userId, directUser.id));
      await tx
        .update(activityLogs)
        .set({ userId: targetUserId })
        .where(eq(activityLogs.userId, directUser.id));
      await tx
        .update(backgroundTasks)
        .set({ userId: targetUserId })
        .where(eq(backgroundTasks.userId, directUser.id));

      const directSettings = await tx
        .select()
        .from(userSettings)
        .where(eq(userSettings.userId, directUser.id))
        .limit(1);
      const targetSettings = await tx
        .select()
        .from(userSettings)
        .where(eq(userSettings.userId, targetUserId))
        .limit(1);
      if (directSettings[0] && !targetSettings[0]) {
        await tx
          .update(userSettings)
          .set({ userId: targetUserId })
          .where(eq(userSettings.userId, directUser.id));
      }
      await tx.delete(users).where(eq(users.id, directUser.id));
    });
  } catch (error) {
    console.warn('Could not adopt direct workspace data:', error);
  }
}

export async function loadUserWorkspace(userId: number) {
  try {
    const [
      threadRows,
      messageRows,
      scheduleRows,
      contactRows,
      memoryRows,
      settingsRows,
      studioRows,
      logRows,
    ] = await Promise.all([
      db
        .select()
        .from(chatThreads)
        .where(eq(chatThreads.userId, userId))
        .orderBy(desc(chatThreads.pinned), desc(chatThreads.updatedAt)),
      db
        .select()
        .from(chatMessages)
        .where(eq(chatMessages.userId, userId))
        .orderBy(asc(chatMessages.position), asc(chatMessages.createdAt)),
      db
        .select({
          id: scheduledJobs.id,
          date: scheduledJobs.date,
          dateLabel: scheduledJobs.dateLabel,
          time: scheduledJobs.time,
          scheduledAtMs: scheduledJobs.scheduledAtMs,
          scheduledAtIso: scheduledJobs.scheduledAtIso,
          timezoneOffsetMinutes: scheduledJobs.timezoneOffsetMinutes,
          timezoneLabel: scheduledJobs.timezoneLabel,
          title: scheduledJobs.title,
          category: scheduledJobs.category,
          notes: scheduledJobs.notes,
          isAutoMessage: scheduledJobs.isAutoMessage,
          recipientName: scheduledJobs.recipientName,
          recipientTarget: scheduledJobs.recipientTarget,
          recipientsJson: scheduledJobs.recipientsJson,
          channel: scheduledJobs.channel,
          occasionTopic: scheduledJobs.occasionTopic,
          generatedMessage: scheduledJobs.generatedMessage,
          autoSendEnabled: scheduledJobs.autoSendEnabled,
          deliveryStatus: scheduledJobs.deliveryStatus,
          deliveryMethod: scheduledJobs.deliveryMethod,
          deliveryNote: scheduledJobs.deliveryNote,
          sentAt: scheduledJobs.sentAt,
          sentAtIso: scheduledJobs.sentAtIso,
          completed: scheduledJobs.completed,
          hasMedia: scheduledJobs.hasMedia,
          mediaMimeType: scheduledJobs.mediaMimeType,
          mediaTitle: scheduledJobs.mediaTitle,
          mediaUrl: scheduledJobs.mediaUrl,
          attempts: scheduledJobs.attempts,
          dispatchedByServer: scheduledJobs.dispatchedByServer,
        })
        .from(scheduledJobs)
        .where(eq(scheduledJobs.userId, userId))
        .orderBy(asc(scheduledJobs.scheduledAtMs)),
      db
        .select()
        .from(contacts)
        .where(eq(contacts.userId, userId))
        .orderBy(asc(contacts.createdAt)),
      db
        .select()
        .from(memories)
        .where(eq(memories.userId, userId))
        .orderBy(desc(memories.updatedAt)),
      db.select().from(userSettings).where(eq(userSettings.userId, userId)).limit(1),
      db.select().from(studioState).where(eq(studioState.userId, userId)),
      db
        .select()
        .from(activityLogs)
        .where(eq(activityLogs.userId, userId))
        .orderBy(desc(activityLogs.createdAt))
        .limit(60),
    ]);

    const messagesByThread = new Map<string, any[]>();
    for (const msg of messageRows) {
      const payload =
        msg.payloadJson && typeof msg.payloadJson === 'object' ? (msg.payloadJson as any) : {};
      const hydrated = {
        ...payload,
        id: msg.id,
        role: msg.role,
        text: msg.text,
        timestamp: msg.timestampLabel || payload.timestamp || '',
        modelUsed: msg.modelUsed || payload.modelUsed || undefined,
        routingMode: msg.routingMode || payload.routingMode || undefined,
      };
      const arr = messagesByThread.get(msg.threadId) || [];
      arr.push(hydrated);
      messagesByThread.set(msg.threadId, arr);
    }

    const threads = threadRows.map((t) => ({
      id: t.id,
      title: t.title,
      pinned: t.pinned,
      routingMode: t.routingMode,
      updatedAt: t.updatedAtLabel || 'Recently',
      messages: messagesByThread.get(t.id) || [],
    }));

    const scheduleItems = scheduleRows.map((s) => ({
      id: s.id,
      date: s.date,
      dateLabel: s.dateLabel,
      time: s.time,
      scheduledAtMs: s.scheduledAtMs,
      scheduledAtIso: s.scheduledAtIso,
      timezoneOffsetMinutes: s.timezoneOffsetMinutes,
      timezoneLabel: s.timezoneLabel,
      title: s.title,
      category: s.category,
      notes: s.notes,
      isAutoMessage: s.isAutoMessage,
      recipientName: s.recipientName,
      recipientTarget: s.recipientTarget,
      recipients: Array.isArray(s.recipientsJson) ? s.recipientsJson : [],
      channel: s.channel,
      occasionTopic: s.occasionTopic,
      generatedMessage: s.generatedMessage,
      autoSendEnabled: s.autoSendEnabled,
      deliveryStatus: s.deliveryStatus,
      deliveryMethod: s.deliveryMethod || undefined,
      deliveryNote: s.deliveryNote || undefined,
      sentAt: s.sentAt || undefined,
      sentAtIso: s.sentAtIso || undefined,
      completed: s.completed,
      hasMedia: s.hasMedia,
      mediaMimeType: s.mediaMimeType || undefined,
      mediaTitle: s.mediaTitle || undefined,
      mediaUrl: s.mediaUrl || (s.hasMedia ? `/api/friday/media/${encodeURIComponent(s.id)}` : undefined),
      attempts: s.attempts,
      dispatchedByServer: s.dispatchedByServer,
    }));

    const studioMap: Record<string, any> = {};
    for (const row of studioRows) {
      studioMap[row.stateKey] = row.dataJson;
    }

    const settings = settingsRows[0] || null;
    return {
      threads,
      scheduleItems,
      contacts: contactRows.map((c) => ({
        id: c.id,
        name: c.name,
        phone: c.phone,
        email: c.email,
        relation: c.relationship || 'Contact',
      })),
      memories: memoryRows.map((m) => ({
        id: m.id,
        key: m.title || 'Saved Note',
        content: m.content || '',
        category: (m.category || 'Fact') as string,
        updatedAt: (m.updatedAt || m.createdAt).toISOString(),
        source:
          m.category === 'Auto-Learned'
            ? 'auto-learned'
            : m.category === 'Live Digest'
            ? 'auto-update'
            : 'user',
      })),
      settings: settings
        ? {
            language: settings.language,
            voicePreset: settings.voicePreset,
            theme: settings.theme,
            autoOpenWhatsapp: settings.autoOpenWhatsapp,
            welcomeDismissed: settings.welcomeDismissed,
            profile: settings.profileJson,
            autoSystemSettings: settings.autoSystemSettingsJson,
            coderParams: settings.coderParamsJson,
          }
        : null,
      studioState: studioMap,
      repairLogs: logRows.map((l) => ({
        id: l.id,
        timestamp: l.timestampLabel || l.createdAt.toISOString(),
        issue: l.title || 'System Log',
        actionTaken: l.detail || '',
        category: l.entryType || 'storage',
        status: l.status === 'updated' ? 'updated' : 'fixed',
      })),
    };
  } catch (error) {
    console.error('Failed to load user workspace from SQL:', error);
    throw new Error('Could not load your saved workspace from the database.', { cause: error });
  }
}

export async function replaceUserThreads(userId: number, threadList: any[]) {
  try {
    await db.transaction(async (tx) => {
      const existing = await tx
        .select({ id: chatThreads.id })
        .from(chatThreads)
        .where(eq(chatThreads.userId, userId));
      const nextIds = new Set(threadList.map((t) => String(t?.id || '')).filter(Boolean));
      const toDelete = existing.map((e) => e.id).filter((id) => !nextIds.has(id));
      if (toDelete.length > 0) {
        await tx
          .delete(chatThreads)
          .where(and(eq(chatThreads.userId, userId), inArray(chatThreads.id, toDelete)));
      }

      for (const rawThread of threadList.slice(0, 100)) {
        const threadId = String(rawThread?.id || '').trim();
        if (!threadId) continue;
        await tx
          .insert(chatThreads)
          .values({
            id: threadId,
            userId,
            title: String(rawThread.title || 'New Chat').slice(0, 200),
            pinned: Boolean(rawThread.pinned),
            routingMode: String(rawThread.routingMode || 'auto').slice(0, 40),
            updatedAtLabel: String(rawThread.updatedAt || 'Just now').slice(0, 60),
            updatedAt: new Date(),
          })
          .onConflictDoUpdate({
            target: chatThreads.id,
            set: {
              title: String(rawThread.title || 'New Chat').slice(0, 200),
              pinned: Boolean(rawThread.pinned),
              routingMode: String(rawThread.routingMode || 'auto').slice(0, 40),
              updatedAtLabel: String(rawThread.updatedAt || 'Just now').slice(0, 60),
              updatedAt: new Date(),
            },
          });

        const msgs = Array.isArray(rawThread.messages) ? rawThread.messages : [];
        const activeBgRows = await tx
          .select({ assistantMessageId: backgroundTasks.assistantMessageId })
          .from(backgroundTasks)
          .where(
            and(
              eq(backgroundTasks.userId, userId),
              eq(backgroundTasks.threadId, threadId),
              or(eq(backgroundTasks.status, 'pending'), eq(backgroundTasks.status, 'running'))
            )
          );
        const protectedMsgIds = new Set(activeBgRows.map((r) => r.assistantMessageId));

        const existingMsgs = await tx
          .select({ id: chatMessages.id })
          .from(chatMessages)
          .where(and(eq(chatMessages.threadId, threadId), eq(chatMessages.userId, userId)));
        const nextMsgIds = new Set(msgs.map((m: any) => String(m?.id || '')).filter(Boolean));
        const delMsgIds = existingMsgs
          .map((e) => e.id)
          .filter((id) => !nextMsgIds.has(id) && !protectedMsgIds.has(id));
        if (delMsgIds.length > 0) {
          await tx
            .delete(chatMessages)
            .where(and(eq(chatMessages.userId, userId), inArray(chatMessages.id, delMsgIds)));
        }

        for (let idx = 0; idx < msgs.length; idx++) {
          const m = msgs[idx];
          const msgId = String(m?.id || `${threadId}-m-${idx}`).slice(0, 120);
          // Do not overwrite an in-flight background answer with a stale client placeholder
          if (protectedMsgIds.has(msgId) && m?.isStreaming) continue;
          const { id: _id, role, text, timestamp: ts, modelUsed, routingMode, ...rest } = m || {};
          await tx
            .insert(chatMessages)
            .values({
              id: msgId,
              threadId,
              userId,
              role: String(role || 'user').slice(0, 20),
              text: String(text || ''),
              timestampLabel: String(ts || '').slice(0, 60),
              modelUsed: typeof modelUsed === 'string' ? modelUsed.slice(0, 80) : null,
              routingMode: typeof routingMode === 'string' ? routingMode.slice(0, 40) : null,
              payloadJson: rest,
              position: idx,
            })
            .onConflictDoUpdate({
              target: chatMessages.id,
              set: {
                role: String(role || 'user').slice(0, 20),
                text: String(text || ''),
                timestampLabel: String(ts || '').slice(0, 60),
                modelUsed: typeof modelUsed === 'string' ? modelUsed.slice(0, 80) : null,
                routingMode: typeof routingMode === 'string' ? routingMode.slice(0, 40) : null,
                payloadJson: rest,
                position: idx,
              },
            });
        }
      }
    });
  } catch (error) {
    console.error('Failed to persist chat threads in SQL:', error);
    throw new Error('Could not save chat history to the database.', { cause: error });
  }
}

export async function replaceUserContacts(userId: number, contactList: any[]) {
  try {
    await db.transaction(async (tx) => {
      await tx.delete(contacts).where(eq(contacts.userId, userId));
      const rows = contactList.slice(0, 300).map((c, idx) => ({
        id: String(c?.id || `c-${userId}-${idx}-${Date.now()}`).slice(0, 120),
        userId,
        name: String(c?.name || 'Contact').slice(0, 120),
        phone: String(c?.phone || '').slice(0, 60),
        email: String(c?.email || '').slice(0, 160),
        relationship: String(c?.relation || c?.relationship || 'Contact').slice(0, 80),
        notes: String(c?.notes || '').slice(0, 500),
      }));
      if (rows.length > 0) {
        await tx.insert(contacts).values(rows).onConflictDoNothing();
      }
    });
  } catch (error) {
    console.error('Failed to persist contacts in SQL:', error);
    throw new Error('Could not save contacts to the database.', { cause: error });
  }
}

export async function replaceUserMemories(userId: number, memoryList: any[]) {
  try {
    await db.transaction(async (tx) => {
      await tx.delete(memories).where(eq(memories.userId, userId));
      const rows = memoryList.slice(0, 300).map((m, idx) => ({
        id: String(m?.id || `mem-${userId}-${idx}-${Date.now()}`).slice(0, 120),
        userId,
        title: String(m?.key || m?.title || 'Saved Note').slice(0, 160),
        content: String(m?.content || '').slice(0, 2000),
        category: String(m?.category || 'Personal').slice(0, 60),
        updatedAt: new Date(),
      }));
      if (rows.length > 0) {
        await tx.insert(memories).values(rows).onConflictDoNothing();
      }
    });
  } catch (error) {
    console.error('Failed to persist memories in SQL:', error);
    throw new Error('Could not save memories to the database.', { cause: error });
  }
}

export async function upsertUserSettings(
  userId: number,
  patch: {
    language?: string;
    voicePreset?: string;
    theme?: string;
    autoOpenWhatsapp?: boolean;
    welcomeDismissed?: boolean;
    profile?: any;
    autoSystemSettings?: any;
    coderParams?: any;
  }
) {
  try {
    const existing = await db
      .select()
      .from(userSettings)
      .where(eq(userSettings.userId, userId))
      .limit(1);
    const current = existing[0];
    const [row] = await db
      .insert(userSettings)
      .values({
        userId,
        language: patch.language ?? current?.language ?? 'English',
        voicePreset: patch.voicePreset ?? current?.voicePreset ?? 'Kore',
        theme: patch.theme ?? current?.theme ?? 'auto',
        autoOpenWhatsapp: patch.autoOpenWhatsapp ?? current?.autoOpenWhatsapp ?? true,
        welcomeDismissed: patch.welcomeDismissed ?? current?.welcomeDismissed ?? false,
        profileJson: patch.profile !== undefined ? patch.profile : current?.profileJson ?? null,
        autoSystemSettingsJson:
          patch.autoSystemSettings !== undefined
            ? patch.autoSystemSettings
            : current?.autoSystemSettingsJson ?? null,
        coderParamsJson:
          patch.coderParams !== undefined ? patch.coderParams : current?.coderParamsJson ?? null,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: userSettings.userId,
        set: {
          language: patch.language ?? current?.language ?? 'English',
          voicePreset: patch.voicePreset ?? current?.voicePreset ?? 'Kore',
          theme: patch.theme ?? current?.theme ?? 'auto',
          autoOpenWhatsapp: patch.autoOpenWhatsapp ?? current?.autoOpenWhatsapp ?? true,
          welcomeDismissed: patch.welcomeDismissed ?? current?.welcomeDismissed ?? false,
          profileJson: patch.profile !== undefined ? patch.profile : current?.profileJson ?? null,
          autoSystemSettingsJson:
            patch.autoSystemSettings !== undefined
              ? patch.autoSystemSettings
              : current?.autoSystemSettingsJson ?? null,
          coderParamsJson:
            patch.coderParams !== undefined ? patch.coderParams : current?.coderParamsJson ?? null,
          updatedAt: new Date(),
        },
      })
      .returning();
    return row;
  } catch (error) {
    console.error('Failed to save user settings in SQL:', error);
    throw new Error('Could not save settings to the database.', { cause: error });
  }
}

export async function upsertStudioState(userId: number, stateKey: string, dataJson: any) {
  try {
    const [row] = await db
      .insert(studioState)
      .values({
        userId,
        stateKey: String(stateKey).slice(0, 80),
        dataJson: dataJson ?? {},
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: [studioState.userId, studioState.stateKey],
        set: {
          dataJson: dataJson ?? {},
          updatedAt: new Date(),
        },
      })
      .returning();
    return row;
  } catch (error) {
    console.error('Failed to save studio state in SQL:', error);
    throw new Error('Could not save studio data to the database.', { cause: error });
  }
}

export async function replaceUserLogs(userId: number, entries: any[]) {
  try {
    await db.transaction(async (tx) => {
      await tx.delete(activityLogs).where(eq(activityLogs.userId, userId));
      const rows = entries.slice(0, 60).map((e, idx) => ({
        id: String(e?.id || `log-${userId}-${idx}-${Date.now()}`).slice(0, 120),
        userId,
        entryType: String(e?.category || e?.type || e?.entryType || 'storage').slice(0, 40),
        title: String(e?.issue || e?.title || e?.message || 'Log Entry').slice(0, 200),
        detail: String(e?.actionTaken || e?.detail || e?.fixApplied || '').slice(0, 1000),
        status: String(e?.status || 'fixed').slice(0, 40),
        timestampLabel: String(e?.timestamp || '').slice(0, 60),
      }));
      if (rows.length > 0) {
        await tx.insert(activityLogs).values(rows).onConflictDoNothing();
      }
    });
  } catch (error) {
    console.error('Failed to save activity logs in SQL:', error);
    throw new Error('Could not save activity logs to the database.', { cause: error });
  }
}

export async function upsertSqlScheduledJob(
  userId: number | null,
  job: Record<string, any>,
  mediaBase64?: string | null
) {
  try {
    const id = String(job.id || '').trim();
    if (!id) throw new Error('Job ID missing');
    const values = {
      id,
      userId,
      date: String(job.date || ''),
      dateLabel: String(job.dateLabel || ''),
      time: String(job.time || '09:00'),
      scheduledAtMs: Number(job.scheduledAtMs || Date.now()),
      scheduledAtIso: String(job.scheduledAtIso || new Date().toISOString()),
      timezoneOffsetMinutes: Number(job.timezoneOffsetMinutes || 0),
      timezoneLabel: String(job.timezoneLabel || 'UTC'),
      title: String(job.title || 'Scheduled Message').slice(0, 250),
      category: String(job.category || 'Auto-Message').slice(0, 60),
      notes: String(job.notes || ''),
      isAutoMessage: job.isAutoMessage !== false,
      recipientName: String(job.recipientName || ''),
      recipientTarget: String(job.recipientTarget || ''),
      recipientsJson: Array.isArray(job.recipients) ? job.recipients : [],
      channel: String(job.channel || 'WHATSAPP').slice(0, 20),
      occasionTopic: String(job.occasionTopic || ''),
      generatedMessage: String(job.generatedMessage || ''),
      autoSendEnabled: job.autoSendEnabled !== false,
      deliveryStatus: String(job.deliveryStatus || 'scheduled').slice(0, 30),
      deliveryMethod: job.deliveryMethod ? String(job.deliveryMethod) : null,
      deliveryNote: job.deliveryNote ? String(job.deliveryNote) : null,
      sentAt: job.sentAt ? String(job.sentAt) : null,
      sentAtIso: job.sentAtIso ? String(job.sentAtIso) : null,
      completed: Boolean(job.completed),
      hasMedia: Boolean(job.hasMedia),
      mediaMimeType: job.mediaMimeType ? String(job.mediaMimeType) : null,
      mediaTitle: job.mediaTitle ? String(job.mediaTitle) : null,
      mediaBase64: mediaBase64 !== undefined ? mediaBase64 : undefined,
      mediaUrl: job.mediaUrl ? String(job.mediaUrl) : null,
      attempts: Number(job.attempts || 0),
      dispatchedByServer: Boolean(job.dispatchedByServer),
      updatedAt: new Date(),
    };
    const updateSet: Record<string, any> = { ...values };
    delete updateSet.id;
    if (userId === null) delete updateSet.userId;
    if (mediaBase64 === undefined) delete updateSet.mediaBase64;
    await db
      .insert(scheduledJobs)
      .values(values)
      .onConflictDoUpdate({ target: scheduledJobs.id, set: updateSet });
  } catch (error) {
    console.error('Failed to upsert scheduled job in SQL:', error);
    throw new Error('Could not save scheduled job to the database.', { cause: error });
  }
}

export async function deleteSqlScheduledJob(id: string) {
  try {
    await db.delete(scheduledJobs).where(eq(scheduledJobs.id, id));
  } catch (error) {
    console.error('Failed to delete scheduled job from SQL:', error);
    throw new Error('Could not delete scheduled job from the database.', { cause: error });
  }
}

export async function loadAllSqlScheduledJobs() {
  try {
    return await db.select().from(scheduledJobs).orderBy(asc(scheduledJobs.scheduledAtMs));
  } catch (error) {
    console.error('Failed to load scheduled jobs from SQL:', error);
    return [];
  }
}

export async function getSqlScheduledJobMedia(id: string) {
  try {
    const rows = await db
      .select({
        mediaMimeType: scheduledJobs.mediaMimeType,
        mediaBase64: scheduledJobs.mediaBase64,
      })
      .from(scheduledJobs)
      .where(eq(scheduledJobs.id, id))
      .limit(1);
    return rows[0] || null;
  } catch (error) {
    console.error('Failed to load scheduled job media from SQL:', error);
    return null;
  }
}

export async function enqueueBackgroundChatTask(params: {
  id: string;
  userId: number;
  threadId: string;
  threadTitle: string;
  routingMode: string;
  userMessageId: string;
  userMessageText: string;
  userTimestamp: string;
  assistantMessageId: string;
  prompt: string;
  requestJson: Record<string, any>;
}) {
  try {
    await db.transaction(async (tx) => {
      await tx
        .insert(chatThreads)
        .values({
          id: params.threadId.slice(0, 120),
          userId: params.userId,
          title: (params.threadTitle || params.prompt || 'New Chat').slice(0, 200),
          routingMode: (params.routingMode || 'auto').slice(0, 40),
          updatedAtLabel: 'Just now',
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: chatThreads.id,
          set: {
            updatedAtLabel: 'Just now',
            updatedAt: new Date(),
          },
        });

      const existingMsgs = await tx
        .select({ position: chatMessages.position })
        .from(chatMessages)
        .where(and(eq(chatMessages.threadId, params.threadId), eq(chatMessages.userId, params.userId)))
        .orderBy(desc(chatMessages.position))
        .limit(1);
      const nextPos = (existingMsgs[0]?.position ?? -1) + 1;

      await tx
        .insert(chatMessages)
        .values({
          id: params.userMessageId.slice(0, 120),
          threadId: params.threadId.slice(0, 120),
          userId: params.userId,
          role: 'user',
          text: params.userMessageText,
          timestampLabel: params.userTimestamp.slice(0, 60),
          routingMode: (params.routingMode || 'auto').slice(0, 40),
          payloadJson: { mode: params.routingMode || 'auto' },
          position: nextPos,
        })
        .onConflictDoNothing();

      await tx
        .insert(chatMessages)
        .values({
          id: params.assistantMessageId.slice(0, 120),
          threadId: params.threadId.slice(0, 120),
          userId: params.userId,
          role: 'assistant',
          text: 'Writing your answer in the background... you can close the app and check back anytime.',
          timestampLabel: params.userTimestamp.slice(0, 60),
          routingMode: (params.routingMode || 'auto').slice(0, 40),
          payloadJson: {
            mode: params.routingMode || 'auto',
            isStreaming: true,
            backgroundPending: true,
          },
          position: nextPos + 1,
        })
        .onConflictDoNothing();

      await tx
        .insert(backgroundTasks)
        .values({
          id: params.id.slice(0, 120),
          userId: params.userId,
          threadId: params.threadId.slice(0, 120),
          userMessageId: params.userMessageId.slice(0, 120),
          assistantMessageId: params.assistantMessageId.slice(0, 120),
          prompt: params.prompt,
          requestJson: params.requestJson,
          status: 'pending',
          attempts: 0,
          updatedAt: new Date(),
        })
        .onConflictDoNothing();
    });
  } catch (error) {
    console.error('Failed to enqueue background chat task:', error);
    throw error;
  }
}

export async function markBackgroundTaskRunning(taskId: string) {
  const [row] = await db
    .select({ attempts: backgroundTasks.attempts })
    .from(backgroundTasks)
    .where(eq(backgroundTasks.id, taskId))
    .limit(1);
  await db
    .update(backgroundTasks)
    .set({
      status: 'running',
      attempts: (row?.attempts ?? 0) + 1,
      updatedAt: new Date(),
    })
    .where(eq(backgroundTasks.id, taskId));
}

export async function completeBackgroundChatTask(
  taskId: string,
  assistantMessage: {
    id: string;
    threadId: string;
    userId: number;
    text: string;
    timestamp: string;
    modelUsed?: string;
    routingMode?: string;
    payload: Record<string, any>;
  }
) {
  await db.transaction(async (tx) => {
    await tx
      .update(chatMessages)
      .set({
        text: assistantMessage.text,
        timestampLabel: assistantMessage.timestamp.slice(0, 60),
        modelUsed: assistantMessage.modelUsed ? assistantMessage.modelUsed.slice(0, 80) : null,
        routingMode: assistantMessage.routingMode ? assistantMessage.routingMode.slice(0, 40) : null,
        payloadJson: {
          ...assistantMessage.payload,
          isStreaming: false,
          backgroundPending: false,
          backgroundCompleted: true,
        },
      })
      .where(
        and(
          eq(chatMessages.id, assistantMessage.id),
          eq(chatMessages.userId, assistantMessage.userId)
        )
      );

    await tx
      .update(chatThreads)
      .set({ updatedAtLabel: 'Just now', updatedAt: new Date() })
      .where(
        and(
          eq(chatThreads.id, assistantMessage.threadId),
          eq(chatThreads.userId, assistantMessage.userId)
        )
      );

    await tx
      .update(backgroundTasks)
      .set({
        status: 'completed',
        errorMessage: null,
        updatedAt: new Date(),
        completedAt: new Date(),
      })
      .where(eq(backgroundTasks.id, taskId));
  });
}

export async function failBackgroundChatTask(taskId: string, userId: number, assistantMessageId: string, errorMsg: string) {
  const safeErr = String(errorMsg || 'Unable to generate answer').slice(0, 300);
  await db.transaction(async (tx) => {
    await tx
      .update(chatMessages)
      .set({
        text: `Could not finish generating this answer automatically: ${safeErr}`,
        payloadJson: {
          isStreaming: false,
          backgroundPending: false,
          backgroundError: safeErr,
        },
      })
      .where(and(eq(chatMessages.id, assistantMessageId), eq(chatMessages.userId, userId)));

    await tx
      .update(backgroundTasks)
      .set({
        status: 'failed',
        errorMessage: safeErr,
        updatedAt: new Date(),
      })
      .where(eq(backgroundTasks.id, taskId));
  });
}

export async function listUserBackgroundTasks(userId: number) {
  return db
    .select({
      id: backgroundTasks.id,
      threadId: backgroundTasks.threadId,
      assistantMessageId: backgroundTasks.assistantMessageId,
      prompt: backgroundTasks.prompt,
      status: backgroundTasks.status,
      errorMessage: backgroundTasks.errorMessage,
      createdAt: backgroundTasks.createdAt,
      updatedAt: backgroundTasks.updatedAt,
      completedAt: backgroundTasks.completedAt,
    })
    .from(backgroundTasks)
    .where(eq(backgroundTasks.userId, userId))
    .orderBy(desc(backgroundTasks.createdAt))
    .limit(20);
}

export async function listPendingBackgroundTasks(limit = 10) {
  return db
    .select()
    .from(backgroundTasks)
    .where(or(eq(backgroundTasks.status, 'pending'), eq(backgroundTasks.status, 'running')))
    .orderBy(asc(backgroundTasks.createdAt))
    .limit(limit);
}
