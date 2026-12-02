CREATE TABLE `foods` (
	`id` text PRIMARY KEY NOT NULL,
	`source` text NOT NULL,
	`source_id` text,
	`name` text NOT NULL,
	`name_en` text,
	`brand` text,
	`barcode` text,
	`category` text,
	`basis` text DEFAULT 'g' NOT NULL,
	`per100` text NOT NULL,
	`servings` text NOT NULL,
	`nova_group` integer,
	`nutriscore` text,
	`anvisa_flags` text,
	`image_url` text,
	`is_favorite` integer DEFAULT false NOT NULL,
	`last_used_at` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `foods_barcode_idx` ON `foods` (`barcode`);--> statement-breakpoint
CREATE INDEX `foods_source_idx` ON `foods` (`source`);--> statement-breakpoint
CREATE TABLE `log_entries` (
	`id` text PRIMARY KEY NOT NULL,
	`date` text NOT NULL,
	`meal` text NOT NULL,
	`food_id` text,
	`name` text NOT NULL,
	`brand` text,
	`amount` real NOT NULL,
	`unit` text NOT NULL,
	`serving_label` text,
	`nutrients` text NOT NULL,
	`source` text NOT NULL,
	`confidence` text,
	`scan_id` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `log_entries_date_idx` ON `log_entries` (`date`);--> statement-breakpoint
CREATE TABLE `profile` (
	`id` integer PRIMARY KEY NOT NULL,
	`sex` text NOT NULL,
	`birth_date` text NOT NULL,
	`height_cm` real NOT NULL,
	`activity_level` text NOT NULL,
	`goal` text NOT NULL,
	`target_weight_kg` real,
	`weekly_rate_kg` real DEFAULT 0.5 NOT NULL,
	`energy_method` text DEFAULT 'eer2023' NOT NULL,
	`macro_preset` text DEFAULT 'balanced' NOT NULL,
	`custom_macros` text,
	`pregnant_or_lactating` integer DEFAULT false NOT NULL,
	`maintenance_override_kcal` real,
	`water_goal_ml` integer,
	`auto_log_scans` integer DEFAULT false NOT NULL,
	`meals_config` text NOT NULL,
	`consent_at` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `scans` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` text NOT NULL,
	`mode` text NOT NULL,
	`model` text,
	`latency_ms` integer,
	`input_tokens` integer,
	`output_tokens` integer,
	`cost_usd` real,
	`status` text NOT NULL,
	`error` text
);
--> statement-breakpoint
CREATE TABLE `settings` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text
);
--> statement-breakpoint
CREATE TABLE `water_entries` (
	`id` text PRIMARY KEY NOT NULL,
	`date` text NOT NULL,
	`ml` integer NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `water_entries_date_idx` ON `water_entries` (`date`);--> statement-breakpoint
CREATE TABLE `weight_entries` (
	`id` text PRIMARY KEY NOT NULL,
	`date` text NOT NULL,
	`weight_kg` real NOT NULL,
	`waist_cm` real,
	`body_fat_pct` real,
	`note` text,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `weight_entries_date_idx` ON `weight_entries` (`date`);