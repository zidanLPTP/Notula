CREATE TABLE `segments` (
	`id` text PRIMARY KEY NOT NULL,
	`source_id` text NOT NULL,
	`idx` integer NOT NULL,
	`speaker_label` text,
	`is_phone_label` integer DEFAULT false NOT NULL,
	`person_id` text,
	`ts` text,
	`start_ms` integer,
	`end_ms` integer,
	`text` text NOT NULL,
	FOREIGN KEY (`source_id`) REFERENCES `sources`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`person_id`) REFERENCES `people`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `idx_segments_source_idx` ON `segments` (`source_id`,`idx`);--> statement-breakpoint
CREATE TABLE `sources` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`project_id` text NOT NULL,
	`type` text NOT NULL,
	`title` text NOT NULL,
	`occurred_at` text,
	`content_hash` text NOT NULL,
	`raw_text` text,
	`meta` text DEFAULT '{}' NOT NULL,
	`status` text DEFAULT 'done' NOT NULL,
	`progress_step` text,
	`retention` text DEFAULT 'keep' NOT NULL,
	`delete_at` text,
	`created_by` text NOT NULL,
	`created_at` text NOT NULL,
	`error` text,
	FOREIGN KEY (`workspace_id`) REFERENCES `workspaces`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `idx_sources_workspace_project_created` ON `sources` (`workspace_id`,`project_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `idx_sources_project_hash` ON `sources` (`project_id`,`content_hash`);--> statement-breakpoint
CREATE INDEX `idx_sources_retention_delete` ON `sources` (`retention`,`delete_at`);