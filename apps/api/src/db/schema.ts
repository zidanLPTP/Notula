import {
  boolean,
  customType,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

const timestamptzIso = customType<{ data: string; driverData: string | Date }>({
  dataType() {
    return 'timestamptz';
  },
  fromDriver(nilai: string | Date): string {
    return nilai instanceof Date ? nilai.toISOString() : new Date(nilai).toISOString();
  },
});

export const users = pgTable('users', {
  id: text('id').primaryKey(),
  email: text('email').notNull().unique(),
  password_hash: text('password_hash').notNull(),
  name: text('name').notNull(),
  tz: text('tz').notNull().default('Asia/Jakarta'),
  email_verified_at: timestamptzIso('email_verified_at', { withTimezone: true, mode: 'string' }),
  created_at: timestamptzIso('created_at', { withTimezone: true, mode: 'string' }).notNull(),
});

export const workspaces = pgTable('workspaces', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  owner_id: text('owner_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  next_item_number: integer('next_item_number').notNull().default(1),
  created_at: timestamptzIso('created_at', { withTimezone: true, mode: 'string' }).notNull(),
});

export const memberships = pgTable(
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

export const projects = pgTable(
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
    archived_at: timestamptzIso('archived_at', { withTimezone: true, mode: 'string' }),
    created_at: timestamptzIso('created_at', { withTimezone: true, mode: 'string' }).notNull(),
    updated_at: timestamptzIso('updated_at', { withTimezone: true, mode: 'string' }).notNull(),
  },
  (tabel) => [index('idx_projects_workspace_archived').on(tabel.workspace_id, tabel.archived_at)],
);

export const people = pgTable(
  'people',
  {
    id: text('id').primaryKey(),
    workspace_id: text('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    project_id: text('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    display_name: text('display_name').notNull(),
    aliases: jsonb('aliases').$type<string[]>().notNull().default([]),
    user_id: text('user_id').references(() => users.id, { onDelete: 'set null' }),
  },
  (tabel) => [
    index('idx_people_workspace').on(tabel.workspace_id),
    index('idx_people_project').on(tabel.project_id),
  ],
);

export const sessions = pgTable(
  'sessions',
  {
    id: text('id').primaryKey(),
    user_id: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    token_hash: text('token_hash').notNull().unique(),
    expires_at: timestamptzIso('expires_at', { withTimezone: true, mode: 'string' }).notNull(),
    created_at: timestamptzIso('created_at', { withTimezone: true, mode: 'string' }).notNull(),
  },
  (tabel) => [index('idx_sessions_expires').on(tabel.expires_at)],
);

export const authTokens = pgTable(
  'auth_tokens',
  {
    id: text('id').primaryKey(),
    user_id: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    type: text('type').notNull(),
    token_hash: text('token_hash').notNull().unique(),
    expires_at: timestamptzIso('expires_at', { withTimezone: true, mode: 'string' }).notNull(),
    used_at: timestamptzIso('used_at', { withTimezone: true, mode: 'string' }),
    created_at: timestamptzIso('created_at', { withTimezone: true, mode: 'string' }).notNull(),
  },
  (tabel) => [
    index('idx_auth_tokens_user_type_created').on(tabel.user_id, tabel.type, tabel.created_at),
    index('idx_auth_tokens_expires').on(tabel.expires_at),
  ],
);

export const sources = pgTable(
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
    occurred_at: timestamptzIso('occurred_at', { withTimezone: true, mode: 'string' }),
    content_hash: text('content_hash').notNull(),
    raw_text: text('raw_text'),
    meta: jsonb('meta').$type<Record<string, unknown>>().notNull().default({}),
    status: text('status').notNull().default('done'),
    progress_step: text('progress_step'),
    retention: text('retention').notNull().default('keep'),
    delete_at: timestamptzIso('delete_at', { withTimezone: true, mode: 'string' }),
    created_by: text('created_by')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    created_at: timestamptzIso('created_at', { withTimezone: true, mode: 'string' }).notNull(),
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

export const segments = pgTable(
  'segments',
  {
    id: text('id').primaryKey(),
    source_id: text('source_id')
      .notNull()
      .references(() => sources.id, { onDelete: 'cascade' }),
    idx: integer('idx').notNull(),
    speaker_label: text('speaker_label'),
    is_phone_label: boolean('is_phone_label').notNull().default(false),
    person_id: text('person_id').references(() => people.id, { onDelete: 'set null' }),
    ts: timestamptzIso('ts', { withTimezone: true, mode: 'string' }),
    start_ms: integer('start_ms'),
    end_ms: integer('end_ms'),
    text: text('text').notNull(),
  },
  (tabel) => [index('idx_segments_source_idx').on(tabel.source_id, tabel.idx)],
);

export const items = pgTable(
  'items',
  {
    id: text('id').primaryKey(),
    workspace_id: text('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    project_id: text('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    display_number: integer('display_number').notNull(),
    kind: text('kind').notNull(),
    title: text('title').notNull(),
    description: text('description').notNull().default(''),
    assignee_person_id: text('assignee_person_id').references(() => people.id, {
      onDelete: 'set null',
    }),
    assignee_reason: text('assignee_reason'),
    candidate_assignee_name: text('candidate_assignee_name'),
    due_at: timestamptzIso('due_at', { withTimezone: true, mode: 'string' }),
    due_raw: text('due_raw'),
    due_approx: boolean('due_approx').notNull().default(false),
    review_state: text('review_state').notNull().default('draft'),
    work_state: text('work_state').notNull().default('todo'),
    confidence: doublePrecision('confidence').notNull().default(0.5),
    needs_check: boolean('needs_check').notNull().default(false),
    possibly_answered: boolean('possibly_answered').notNull().default(false),
    extractor_tier: text('extractor_tier').notNull().default('rules'),
    canonical_id: text('canonical_id'),
    created_at: timestamptzIso('created_at', { withTimezone: true, mode: 'string' }).notNull(),
    updated_at: timestamptzIso('updated_at', { withTimezone: true, mode: 'string' }).notNull(),
  },
  (tabel) => [
    index('idx_items_scope_states').on(
      tabel.workspace_id,
      tabel.project_id,
      tabel.review_state,
      tabel.work_state,
      tabel.due_at,
    ),
    uniqueIndex('uq_items_workspace_display').on(tabel.workspace_id, tabel.display_number),
    index('idx_items_canonical').on(tabel.canonical_id),
  ],
);

export const itemMentions = pgTable(
  'item_mentions',
  {
    id: text('id').primaryKey(),
    item_id: text('item_id')
      .notNull()
      .references(() => items.id, { onDelete: 'cascade' }),
    source_id: text('source_id')
      .notNull()
      .references(() => sources.id, { onDelete: 'cascade' }),
    segment_id: text('segment_id').references(() => segments.id, { onDelete: 'set null' }),
    segment_idx: integer('segment_idx'),
    start_offset: integer('start_offset'),
    end_offset: integer('end_offset'),
    quote: text('quote').notNull(),
    created_at: timestamptzIso('created_at', { withTimezone: true, mode: 'string' }).notNull(),
  },
  (tabel) => [
    index('idx_item_mentions_item').on(tabel.item_id),
    index('idx_item_mentions_source').on(tabel.source_id),
  ],
);

export const itemEvents = pgTable(
  'item_events',
  {
    id: text('id').primaryKey(),
    item_id: text('item_id')
      .notNull()
      .references(() => items.id, { onDelete: 'cascade' }),
    type: text('type').notNull(),
    actor_label: text('actor_label').notNull(),
    payload: jsonb('payload').$type<Record<string, unknown>>().notNull().default({}),
    created_at: timestamptzIso('created_at', { withTimezone: true, mode: 'string' }).notNull(),
  },
  (tabel) => [index('idx_item_events_item').on(tabel.item_id, tabel.created_at)],
);

export const itemProposals = pgTable(
  'item_proposals',
  {
    id: text('id').primaryKey(),
    workspace_id: text('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    project_id: text('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    source_id: text('source_id')
      .notNull()
      .references(() => sources.id, { onDelete: 'cascade' }),
    draft_item_id: text('draft_item_id').references(() => items.id, { onDelete: 'cascade' }),
    target_item_id: text('target_item_id')
      .notNull()
      .references(() => items.id, { onDelete: 'cascade' }),
    proposal_type: text('proposal_type').notNull(),
    proposed_payload: jsonb('proposed_payload')
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
    score: doublePrecision('score'),
    status: text('status').notNull().default('pending'),
    created_at: timestamptzIso('created_at', { withTimezone: true, mode: 'string' }).notNull(),
    resolved_at: timestamptzIso('resolved_at', { withTimezone: true, mode: 'string' }),
  },
  (tabel) => [index('idx_item_proposals_project_status').on(tabel.project_id, tabel.status)],
);

export const labelSamples = pgTable(
  'label_samples',
  {
    id: text('id').primaryKey(),
    workspace_id: text('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    text: text('text').notNull(),
    label: text('label').notNull(),
    origin: text('origin').notNull().default('review_correction'),
    created_at: timestamptzIso('created_at', { withTimezone: true, mode: 'string' }).notNull(),
  },
  (tabel) => [index('idx_label_samples_workspace').on(tabel.workspace_id, tabel.created_at)],
);

export const jobs = pgTable(
  'jobs',
  {
    id: text('id').primaryKey(),
    type: text('type').notNull(),
    payload: jsonb('payload').$type<Record<string, unknown>>().notNull().default({}),
    status: text('status').notNull().default('pending'),
    attempts: integer('attempts').notNull().default(0),
    run_at: timestamptzIso('run_at', { withTimezone: true, mode: 'string' }).notNull(),
    last_error: text('last_error'),
    created_at: timestamptzIso('created_at', { withTimezone: true, mode: 'string' }).notNull(),
    updated_at: timestamptzIso('updated_at', { withTimezone: true, mode: 'string' }).notNull(),
  },
  (tabel) => [index('idx_jobs_status_run_at').on(tabel.status, tabel.run_at)],
);

export const shareLinks = pgTable(
  'share_links',
  {
    id: text('id').primaryKey(),
    workspace_id: text('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    target_type: text('target_type').notNull(),
    target_id: text('target_id').notNull(),
    token_hash: text('token_hash').notNull().unique(),
    permission: text('permission').notNull().default('view'),
    include_raw_text: boolean('include_raw_text').notNull().default(false),
    revoked_at: timestamptzIso('revoked_at', { withTimezone: true, mode: 'string' }),
    created_at: timestamptzIso('created_at', { withTimezone: true, mode: 'string' }).notNull(),
  },
  (tabel) => [
    index('idx_share_links_workspace_target').on(
      tabel.workspace_id,
      tabel.target_type,
      tabel.target_id,
    ),
  ],
);

export const guestSessions = pgTable(
  'guest_sessions',
  {
    id: text('id').primaryKey(),
    share_link_id: text('share_link_id')
      .notNull()
      .references(() => shareLinks.id, { onDelete: 'cascade' }),
    token_hash: text('token_hash').notNull().unique(),
    alias_name: text('alias_name').notNull(),
    expires_at: timestamptzIso('expires_at', { withTimezone: true, mode: 'string' }).notNull(),
    created_at: timestamptzIso('created_at', { withTimezone: true, mode: 'string' }).notNull(),
  },
  (tabel) => [index('idx_guest_sessions_link_expires').on(tabel.share_link_id, tabel.expires_at)],
);

export const aiSettings = pgTable('ai_settings', {
  workspace_id: text('workspace_id')
    .primaryKey()
    .references(() => workspaces.id, { onDelete: 'cascade' }),
  mode: text('mode').notNull().default('off'),
  extraction_strategy: text('extraction_strategy').notNull().default('selective'),
  base_url: text('base_url'),
  model: text('model'),
  api_key_enc: text('api_key_enc'),
  monthly_budget_usd: doublePrecision('monthly_budget_usd').notNull().default(5),
  redact_pii: boolean('redact_pii').notNull().default(true),
  updated_at: timestamptzIso('updated_at', { withTimezone: true, mode: 'string' }).notNull(),
});

export const llmProviders = pgTable(
  'llm_providers',
  {
    id: text('id').primaryKey(),
    workspace_id: text('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    slot: integer('slot').notNull(),
    label: text('label').notNull(),
    base_url: text('base_url').notNull(),
    model: text('model').notNull(),
    api_key_enc: text('api_key_enc'),
    is_enabled: boolean('is_enabled').notNull().default(true),
    status: text('status').notNull().default('active'),
    consecutive_failures: integer('consecutive_failures').notNull().default(0),
    cooldown_until: timestamptzIso('cooldown_until', { withTimezone: true, mode: 'string' }),
    last_error_code: text('last_error_code'),
    last_error_message: text('last_error_message'),
    last_checked_at: timestamptzIso('last_checked_at', { withTimezone: true, mode: 'string' }),
    created_at: timestamptzIso('created_at', { withTimezone: true, mode: 'string' }).notNull(),
    updated_at: timestamptzIso('updated_at', { withTimezone: true, mode: 'string' }).notNull(),
  },
  (tabel) => [uniqueIndex('uq_llm_providers_workspace_slot').on(tabel.workspace_id, tabel.slot)],
);

export const llmUsage = pgTable(
  'llm_usage',
  {
    id: text('id').primaryKey(),
    workspace_id: text('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    day: text('day').notNull(),
    calls: integer('calls').notNull().default(0),
    tokens_in: integer('tokens_in').notNull().default(0),
    tokens_out: integer('tokens_out').notNull().default(0),
    cost_est_usd: doublePrecision('cost_est_usd').notNull().default(0),
    cache_hits: integer('cache_hits').notNull().default(0),
  },
  (tabel) => [uniqueIndex('uq_llm_usage_workspace_day').on(tabel.workspace_id, tabel.day)],
);

export const llmCache = pgTable('llm_cache', {
  key: text('key').primaryKey(),
  response: jsonb('response').$type<Record<string, unknown>>().notNull(),
  created_at: timestamptzIso('created_at', { withTimezone: true, mode: 'string' }).notNull(),
});

export const projectDocuments = pgTable(
  'project_documents',
  {
    id: text('id').primaryKey(),
    workspace_id: text('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    project_id: text('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    filename: text('filename').notNull(),
    mime_type: text('mime_type').notNull(),
    byte_size: integer('byte_size').notNull(),
    content_hash: text('content_hash').notNull(),
    page_count: integer('page_count'),
    extraction_status: text('extraction_status').notNull().default('pending'),
    parser_mode: text('parser_mode').notNull().default('local_text'),
    storage_path: text('storage_path'),
    error_message: text('error_message'),
    created_at: timestamptzIso('created_at', { withTimezone: true, mode: 'string' }).notNull(),
    updated_at: timestamptzIso('updated_at', { withTimezone: true, mode: 'string' }).notNull(),
  },
  (tabel) => [
    index('idx_project_documents_workspace_project').on(tabel.workspace_id, tabel.project_id),
    uniqueIndex('uq_project_documents_project_hash').on(tabel.project_id, tabel.content_hash),
  ],
);

export const documentChunks = pgTable(
  'document_chunks',
  {
    id: text('id').primaryKey(),
    document_id: text('document_id')
      .notNull()
      .references(() => projectDocuments.id, { onDelete: 'cascade' }),
    workspace_id: text('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    project_id: text('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    page_number: integer('page_number'),
    chunk_index: integer('chunk_index').notNull(),
    element_type: text('element_type').notNull().default('text'),
    caption_or_heading: text('caption_or_heading'),
    content_text: text('content_text').notNull(),
    visual_summary_status: text('visual_summary_status').notNull().default('not_needed'),
    metadata_json: jsonb('metadata_json').$type<Record<string, unknown>>().notNull().default({}),
    created_at: timestamptzIso('created_at', { withTimezone: true, mode: 'string' }).notNull(),
  },
  (tabel) => [
    index('idx_document_chunks_document').on(tabel.document_id, tabel.chunk_index),
    index('idx_document_chunks_workspace_project').on(tabel.workspace_id, tabel.project_id),
  ],
);
