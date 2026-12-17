ALTER TABLE "ai_settings" ADD COLUMN IF NOT EXISTS "extraction_strategy" text NOT NULL DEFAULT 'selective';
