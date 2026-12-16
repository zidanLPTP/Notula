CREATE TABLE `item_events` (
	`id` text PRIMARY KEY NOT NULL,
	`item_id` text NOT NULL,
	`type` text NOT NULL,
	`actor_label` text NOT NULL,
	`payload` text DEFAULT '{}' NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`item_id`) REFERENCES `items`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `idx_item_events_item` ON `item_events` (`item_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `item_mentions` (
	`id` text PRIMARY KEY NOT NULL,
	`item_id` text NOT NULL,
	`source_id` text NOT NULL,
	`segment_id` text,
	`segment_idx` integer,
	`start_offset` integer,
	`end_offset` integer,
	`quote` text NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`item_id`) REFERENCES `items`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`source_id`) REFERENCES `sources`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`segment_id`) REFERENCES `segments`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `idx_item_mentions_item` ON `item_mentions` (`item_id`);--> statement-breakpoint
CREATE INDEX `idx_item_mentions_source` ON `item_mentions` (`source_id`);--> statement-breakpoint
CREATE TABLE `item_proposals` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`project_id` text NOT NULL,
	`source_id` text NOT NULL,
	`draft_item_id` text,
	`target_item_id` text NOT NULL,
	`proposal_type` text NOT NULL,
	`proposed_payload` text DEFAULT '{}' NOT NULL,
	`score` real,
	`status` text DEFAULT 'pending' NOT NULL,
	`created_at` text NOT NULL,
	`resolved_at` text,
	FOREIGN KEY (`workspace_id`) REFERENCES `workspaces`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`source_id`) REFERENCES `sources`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`draft_item_id`) REFERENCES `items`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`target_item_id`) REFERENCES `items`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `idx_item_proposals_project_status` ON `item_proposals` (`project_id`,`status`);--> statement-breakpoint
CREATE TABLE `items` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`project_id` text NOT NULL,
	`display_number` integer NOT NULL,
	`kind` text NOT NULL,
	`title` text NOT NULL,
	`description` text DEFAULT '' NOT NULL,
	`assignee_person_id` text,
	`assignee_reason` text,
	`candidate_assignee_name` text,
	`due_at` text,
	`due_raw` text,
	`due_approx` integer DEFAULT false NOT NULL,
	`review_state` text DEFAULT 'draft' NOT NULL,
	`work_state` text DEFAULT 'todo' NOT NULL,
	`confidence` real DEFAULT 0.5 NOT NULL,
	`needs_check` integer DEFAULT false NOT NULL,
	`possibly_answered` integer DEFAULT false NOT NULL,
	`extractor_tier` text DEFAULT 'rules' NOT NULL,
	`canonical_id` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`workspace_id`) REFERENCES `workspaces`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`assignee_person_id`) REFERENCES `people`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `idx_items_scope_states` ON `items` (`workspace_id`,`project_id`,`review_state`,`work_state`,`due_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `uq_items_workspace_display` ON `items` (`workspace_id`,`display_number`);--> statement-breakpoint
CREATE INDEX `idx_items_canonical` ON `items` (`canonical_id`);--> statement-breakpoint
CREATE TABLE `jobs` (
	`id` text PRIMARY KEY NOT NULL,
	`type` text NOT NULL,
	`payload` text DEFAULT '{}' NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`attempts` integer DEFAULT 0 NOT NULL,
	`run_at` text NOT NULL,
	`last_error` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_jobs_status_run_at` ON `jobs` (`status`,`run_at`);--> statement-breakpoint
CREATE TABLE `label_samples` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`text` text NOT NULL,
	`label` text NOT NULL,
	`origin` text DEFAULT 'review_correction' NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`workspace_id`) REFERENCES `workspaces`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `idx_label_samples_workspace` ON `label_samples` (`workspace_id`,`created_at`);