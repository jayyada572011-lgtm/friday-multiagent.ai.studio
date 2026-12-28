import { relations } from 'drizzle-orm';
import {
  bigint,
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name').default('').notNull(),
  photoUrl: text('photo_url'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const chatThreads = pgTable(
  'chat_threads',
  {
    id: text('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').notNull(),
    pinned: boolean('pinned').default(false).notNull(),
    routingMode: text('routing_mode').default('auto').notNull(),
    updatedAtLabel: text('updated_at_label').default('Just now').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('chat_threads_user_idx').on(table.userId)]
);

export const chatMessages = pgTable(
  'chat_messages',
  {
    id: text('id').primaryKey(),
    threadId: text('thread_id')
      .references(() => chatThreads.id, { onDelete: 'cascade' })
      .notNull(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    role: text('role').notNull(),
    text: text('text').notNull(),
    timestampLabel: text('timestamp_label').default('').notNull(),
    modelUsed: text('model_used'),
    routingMode: text('routing_mode'),
    payloadJson: jsonb('payload_json'),
    position: integer('position').default(0).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('chat_messages_thread_idx').on(table.threadId),
    index('chat_messages_user_idx').on(table.userId),
  ]
);

export const scheduledJobs = pgTable(
  'scheduled_jobs',
  {
    id: text('id').primaryKey(),
    userId: integer('user_id').references(() => users.id, { onDelete: 'cascade' }),
    date: text('date').notNull(),
    dateLabel: text('date_label').default('').notNull(),
    time: text('time').notNull(),
    scheduledAtMs: bigint('scheduled_at_ms', { mode: 'number' }).notNull(),
    scheduledAtIso: text('scheduled_at_iso').notNull(),
    timezoneOffsetMinutes: integer('timezone_offset_minutes').default(0).notNull(),
    timezoneLabel: text('timezone_label').default('UTC').notNull(),
    title: text('title').notNull(),
    category: text('category').default('Auto-Message').notNull(),
    notes: text('notes').default('').notNull(),
    isAutoMessage: boolean('is_auto_message').default(true).notNull(),
    recipientName: text('recipient_name').default('').notNull(),
    recipientTarget: text('recipient_target').default('').notNull(),
    recipientsJson: jsonb('recipients_json').default([]).notNull(),
    channel: text('channel').default('WHATSAPP').notNull(),
    occasionTopic: text('occasion_topic').default('').notNull(),
    generatedMessage: text('generated_message').default('').notNull(),
    autoSendEnabled: boolean('auto_send_enabled').default(true).notNull(),
    deliveryStatus: text('delivery_status').default('scheduled').notNull(),
    deliveryMethod: text('delivery_method'),
    deliveryNote: text('delivery_note'),
    sentAt: text('sent_at'),
    sentAtIso: text('sent_at_iso'),
    completed: boolean('completed').default(false).notNull(),
    hasMedia: boolean('has_media').default(false).notNull(),
    mediaMimeType: text('media_mime_type'),
    mediaTitle: text('media_title'),
    mediaBase64: text('media_base64'),
    mediaUrl: text('media_url'),
    attempts: integer('attempts').default(0).notNull(),
    dispatchedByServer: boolean('dispatched_by_server').default(false).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('scheduled_jobs_user_idx').on(table.userId),
    index('scheduled_jobs_status_due_idx').on(table.deliveryStatus, table.scheduledAtMs),
  ]
);

export const contacts = pgTable(
  'contacts',
  {
    id: text('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    name: text('name').notNull(),
    phone: text('phone').default('').notNull(),
    email: text('email').default('').notNull(),
    relationship: text('relationship').default('Contact').notNull(),
    notes: text('notes').default('').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('contacts_user_idx').on(table.userId)]
);

export const memories = pgTable(
  'memories',
  {
    id: text('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').notNull(),
    content: text('content').notNull(),
    category: text('category').default('Personal').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('memories_user_idx').on(table.userId)]
);

export const userSettings = pgTable('user_settings', {
  userId: integer('user_id')
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  language: text('language').default('English').notNull(),
  voicePreset: text('voice_preset').default('Kore').notNull(),
  theme: text('theme').default('dark').notNull(),
  autoOpenWhatsapp: boolean('auto_open_whatsapp').default(true).notNull(),
  welcomeDismissed: boolean('welcome_dismissed').default(false).notNull(),
  profileJson: jsonb('profile_json'),
  autoSystemSettingsJson: jsonb('auto_system_settings_json'),
  coderParamsJson: jsonb('coder_params_json'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const studioState = pgTable(
  'studio_state',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    stateKey: text('state_key').notNull(),
    dataJson: jsonb('data_json').notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('studio_state_user_key_idx').on(table.userId, table.stateKey)]
);

export const activityLogs = pgTable(
  'activity_logs',
  {
    id: text('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    entryType: text('entry_type').default('repair').notNull(),
    title: text('title').notNull(),
    detail: text('detail').default('').notNull(),
    status: text('status').default('ok').notNull(),
    timestampLabel: text('timestamp_label').default('').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('activity_logs_user_idx').on(table.userId)]
);

export const backgroundTasks = pgTable(
  'background_tasks',
  {
    id: text('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    threadId: text('thread_id').notNull(),
    userMessageId: text('user_message_id').notNull(),
    assistantMessageId: text('assistant_message_id').notNull(),
    prompt: text('prompt').notNull(),
    requestJson: jsonb('request_json').notNull(),
    status: text('status').default('pending').notNull(),
    errorMessage: text('error_message'),
    attempts: integer('attempts').default(0).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
    completedAt: timestamp('completed_at'),
  },
  (table) => [
    index('background_tasks_user_idx').on(table.userId),
    index('background_tasks_status_idx').on(table.status, table.createdAt),
  ]
);

export const usersRelations = relations(users, ({ many, one }) => ({
  threads: many(chatThreads),
  scheduledJobs: many(scheduledJobs),
  contacts: many(contacts),
  memories: many(memories),
  studioStates: many(studioState),
  activityLogs: many(activityLogs),
  backgroundTasks: many(backgroundTasks),
  settings: one(userSettings),
}));

export const chatThreadsRelations = relations(chatThreads, ({ one, many }) => ({
  user: one(users, { fields: [chatThreads.userId], references: [users.id] }),
  messages: many(chatMessages),
}));

export const chatMessagesRelations = relations(chatMessages, ({ one }) => ({
  thread: one(chatThreads, { fields: [chatMessages.threadId], references: [chatThreads.id] }),
  user: one(users, { fields: [chatMessages.userId], references: [users.id] }),
}));
