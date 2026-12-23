CREATE TABLE IF NOT EXISTS "project_documents" (
  "id" text PRIMARY KEY NOT NULL,
  "workspace_id" text NOT NULL REFERENCES "workspaces"("id") ON DELETE cascade,
  "project_id" text NOT NULL REFERENCES "projects"("id") ON DELETE cascade,
  "filename" text NOT NULL,
  "mime_type" text NOT NULL,
  "byte_size" integer NOT NULL,
  "content_hash" text NOT NULL,
  "page_count" integer,
  "extraction_status" text NOT NULL DEFAULT 'pending',
  "parser_mode" text NOT NULL DEFAULT 'local_text',
  "storage_path" text,
  "error_message" text,
  "created_at" timestamptz NOT NULL,
  "updated_at" timestamptz NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_project_documents_workspace_project" ON "project_documents" ("workspace_id", "project_id");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "uq_project_documents_project_hash" ON "project_documents" ("project_id", "content_hash");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "document_chunks" (
  "id" text PRIMARY KEY NOT NULL,
  "document_id" text NOT NULL REFERENCES "project_documents"("id") ON DELETE cascade,
  "workspace_id" text NOT NULL REFERENCES "workspaces"("id") ON DELETE cascade,
  "project_id" text NOT NULL REFERENCES "projects"("id") ON DELETE cascade,
  "page_number" integer,
  "chunk_index" integer NOT NULL,
  "element_type" text NOT NULL DEFAULT 'text',
  "caption_or_heading" text,
  "content_text" text NOT NULL,
  "visual_summary_status" text NOT NULL DEFAULT 'not_needed',
  "metadata_json" jsonb NOT NULL DEFAULT '{}'::jsonb,
  "search_tsv" tsvector GENERATED ALWAYS AS (
    to_tsvector('simple', coalesce("caption_or_heading", '') || ' ' || coalesce("content_text", ''))
  ) STORED,
  "created_at" timestamptz NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_document_chunks_document" ON "document_chunks" ("document_id", "chunk_index");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_document_chunks_workspace_project" ON "document_chunks" ("workspace_id", "project_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_document_chunks_search_tsv_gin" ON "document_chunks" USING GIN ("search_tsv");
