CREATE TABLE `guest_sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`share_link_id` text NOT NULL,
	`token_hash` text NOT NULL,
	`alias_name` text NOT NULL,
	`expires_at` text NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`share_link_id`) REFERENCES `share_links`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `guest_sessions_token_hash_unique` ON `guest_sessions` (`token_hash`);--> statement-breakpoint
CREATE INDEX `idx_guest_sessions_link_expires` ON `guest_sessions` (`share_link_id`,`expires_at`);--> statement-breakpoint
CREATE TABLE `share_links` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`target_type` text NOT NULL,
	`target_id` text NOT NULL,
	`token_hash` text NOT NULL,
	`permission` text DEFAULT 'view' NOT NULL,
	`include_raw_text` integer DEFAULT false NOT NULL,
	`revoked_at` text,
	`created_at` text NOT NULL,
	FOREIGN KEY (`workspace_id`) REFERENCES `workspaces`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `share_links_token_hash_unique` ON `share_links` (`token_hash`);--> statement-breakpoint
CREATE INDEX `idx_share_links_workspace_target` ON `share_links` (`workspace_id`,`target_type`,`target_id`);