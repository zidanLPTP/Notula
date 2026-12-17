ALTER TABLE "people" ADD COLUMN IF NOT EXISTS "project_id" text;
--> statement-breakpoint
UPDATE "people" p
SET "project_id" = COALESCE(
  (
    SELECT i."project_id"
    FROM "items" i
    WHERE i."assignee_person_id" = p."id"
    ORDER BY i."created_at" ASC
    LIMIT 1
  ),
  (
    SELECT src."project_id"
    FROM "segments" seg
    INNER JOIN "sources" src ON src."id" = seg."source_id"
    WHERE seg."person_id" = p."id"
    LIMIT 1
  ),
  (
    SELECT pr."id"
    FROM "projects" pr
    WHERE pr."workspace_id" = p."workspace_id"
    ORDER BY pr."created_at" ASC
    LIMIT 1
  )
)
WHERE p."project_id" IS NULL;
--> statement-breakpoint
DELETE FROM "people" WHERE "project_id" IS NULL;
--> statement-breakpoint
DO $$
DECLARE
  rec RECORD;
BEGIN
  FOR rec IN
    SELECT
      p."id",
      p."project_id",
      btrim(regexp_replace(btrim(p."display_name"), '^@+', '')) AS norm_name,
      p."display_name" AS raw_name
    FROM "people" p
  LOOP
    IF rec.norm_name <> '' AND rec.norm_name <> rec.raw_name THEN
      IF NOT EXISTS (
        SELECT 1 FROM "people" p2
        WHERE p2."project_id" = rec."project_id"
          AND p2."id" <> rec."id"
          AND lower(btrim(regexp_replace(btrim(p2."display_name"), '^@+', ''))) = lower(rec.norm_name)
      ) THEN
        UPDATE "people" SET "display_name" = rec.norm_name WHERE "id" = rec."id";
      END IF;
    END IF;
  END LOOP;

  FOR rec IN
    SELECT
      dup."id" AS dup_id,
      canon."id" AS canon_id
    FROM "people" dup
    INNER JOIN LATERAL (
      SELECT p."id"
      FROM "people" p
      WHERE p."project_id" = dup."project_id"
        AND lower(btrim(regexp_replace(btrim(p."display_name"), '^@+', ''))) =
            lower(btrim(regexp_replace(btrim(dup."display_name"), '^@+', '')))
      ORDER BY (p."display_name" LIKE '@%') ASC, p."id" ASC
      LIMIT 1
    ) canon ON canon."id" <> dup."id"
  LOOP
    UPDATE "items" SET "assignee_person_id" = rec.canon_id WHERE "assignee_person_id" = rec.dup_id;
    UPDATE "segments" SET "person_id" = rec.canon_id WHERE "person_id" = rec.dup_id;
    DELETE FROM "people" WHERE "id" = rec.dup_id;
  END LOOP;
END $$;
--> statement-breakpoint
ALTER TABLE "people" ALTER COLUMN "project_id" SET NOT NULL;
--> statement-breakpoint
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'people_project_id_projects_id_fk'
  ) THEN
    ALTER TABLE "people"
      ADD CONSTRAINT "people_project_id_projects_id_fk"
      FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE cascade ON UPDATE no action;
  END IF;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_people_project" ON "people" USING btree ("project_id");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "uidx_people_project_name_norm"
  ON "people" ("project_id", lower(btrim(regexp_replace(btrim("display_name"), '^@+', ''))));
