import { index, integer, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core';

export const users = sqliteTable('users', {
  id: text('id').primaryKey(),
  email: text('email').notNull().unique(),
  password_hash: text('password_hash').notNull(),
  name: text('name').notNull(),
  tz: text('tz').notNull().default('Asia/Jakarta'),
  created_at: text('created_at').notNull(),
});

export const workspaces = sqliteTable('workspaces', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  owner_id: text('owner_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  next_item_number: integer('next_item_number').notNull().default(1),
  created_at: text('created_at').notNull(),
});

export const memberships = sqliteTable(
  'memberships',
  {
    workspace_id: text('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    user_id: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    role: text('role').notNull().default('owner'),
  },
  (tabel) => [primaryKey({ columns: [tabel.workspace_id, tabel.user_id] })],
);

export const projects = sqliteTable(
  'projects',
  {
    id: text('id').primaryKey(),
    workspace_id: text('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    category: text('category').notNull().default('lainnya'),
    focus_summary: text('focus_summary').notNull(),
    start_date: text('start_date'),
    end_date: text('end_date'),
    color: text('color').notNull().default('batu'),
    archived_at: text('archived_at'),
    created_at: text('created_at').notNull(),
    updated_at: text('updated_at').notNull(),
  },
  (tabel) => [index('idx_projects_workspace_archived').on(tabel.workspace_id, tabel.archived_at)],
);

export const people = sqliteTable(
  'people',
  {
    id: text('id').primaryKey(),
    workspace_id: text('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    display_name: text('display_name').notNull(),
    aliases: text('aliases').notNull().default('[]'),
    user_id: text('user_id').references(() => users.id, { onDelete: 'set null' }),
  },
  (tabel) => [index('idx_people_workspace').on(tabel.workspace_id)],
);

export const sessions = sqliteTable(
  'sessions',
  {
    id: text('id').primaryKey(),
    user_id: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    token_hash: text('token_hash').notNull().unique(),
    expires_at: text('expires_at').notNull(),
    created_at: text('created_at').notNull(),
  },
  (tabel) => [index('idx_sessions_expires').on(tabel.expires_at)],
);

export const sources = sqliteTable(
  'sources',
  {
    id: text('id').primaryKey(),
    workspace_id: text('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    project_id: text('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    type: text('type').notNull(),
    title: text('title').notNull(),
    occurred_at: text('occurred_at'),
    content_hash: text('content_hash').notNull(),
    raw_text: text('raw_text'),
    meta: text('meta').notNull().default('{}'),
    status: text('status').notNull().default('done'),
    progress_step: text('progress_step'),
    retention: text('retention').notNull().default('keep'),
    delete_at: text('delete_at'),
    created_by: text('created_by')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    created_at: text('created_at').notNull(),
    error: text('error'),
  },
  (tabel) => [
    index('idx_sources_workspace_project_created').on(
      tabel.workspace_id,
      tabel.project_id,
      tabel.created_at,
    ),
    index('idx_sources_project_hash').on(tabel.project_id, tabel.content_hash),
    index('idx_sources_retention_delete').on(tabel.retention, tabel.delete_at),
  ],
);

export const segments = sqliteTable(
  'segments',
  {
    id: text('id').primaryKey(),
    source_id: text('source_id')
      .notNull()
      .references(() => sources.id, { onDelete: 'cascade' }),
    idx: integer('idx').notNull(),
    speaker_label: text('speaker_label'),
    is_phone_label: integer('is_phone_label', { mode: 'boolean' }).notNull().default(false),
    person_id: text('person_id').references(() => people.id, { onDelete: 'set null' }),
    ts: text('ts'),
    start_ms: integer('start_ms'),
    end_ms: integer('end_ms'),
    text: text('text').notNull(),
  },
  (tabel) => [index('idx_segments_source_idx').on(tabel.source_id, tabel.idx)],
);
