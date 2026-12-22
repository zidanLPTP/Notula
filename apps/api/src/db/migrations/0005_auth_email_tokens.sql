ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "email_verified_at" timestamp with time zone;
CREATE TABLE IF NOT EXISTS "auth_tokens" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL REFERENCES "users"("id") ON DELETE cascade,
	"type" text NOT NULL CHECK ("type" IN ('verify_email', 'reset_password')),
	"token_hash" text NOT NULL UNIQUE,
	"expires_at" timestamp with time zone NOT NULL,
	"used_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE INDEX IF NOT EXISTS "idx_auth_tokens_user_type_created" ON "auth_tokens" USING btree ("user_id","type","created_at" DESC);
CREATE INDEX IF NOT EXISTS "idx_auth_tokens_expires" ON "auth_tokens" USING btree ("expires_at");
