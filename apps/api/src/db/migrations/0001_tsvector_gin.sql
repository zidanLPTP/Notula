-- Kolom tsvector otomatis + indeks GIN untuk pencarian cepat (pengganti FTS5 SQLite)
ALTER TABLE "segments"
  ADD COLUMN "search_tsv" tsvector GENERATED ALWAYS AS (
    to_tsvector('simple', coalesce("text", ''))
  ) STORED;
--> statement-breakpoint
CREATE INDEX "idx_segments_search_tsv_gin" ON "segments" USING GIN ("search_tsv");
--> statement-breakpoint
ALTER TABLE "items"
  ADD COLUMN "search_tsv" tsvector GENERATED ALWAYS AS (
    to_tsvector('simple', coalesce("title", '') || ' ' || coalesce("description", ''))
  ) STORED;
--> statement-breakpoint
CREATE INDEX "idx_items_search_tsv_gin" ON "items" USING GIN ("search_tsv");
--> statement-breakpoint
CREATE INDEX "idx_sources_meta_gin" ON "sources" USING GIN ("meta");
--> statement-breakpoint
CREATE INDEX "idx_jobs_pending_run_at" ON "jobs" ("run_at") WHERE "status" = 'pending';
