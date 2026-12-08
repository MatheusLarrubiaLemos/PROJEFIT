CREATE TABLE `diary_days` (
	`date` text PRIMARY KEY NOT NULL,
	`completed_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `recipe_items` (
	`id` text PRIMARY KEY NOT NULL,
	`recipe_id` text NOT NULL,
	`position` integer NOT NULL,
	`food_id` text,
	`name` text NOT NULL,
	`brand` text,
	`amount` real NOT NULL,
	`unit` text NOT NULL,
	`serving_label` text,
	`nutrients` text NOT NULL,
	`source` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `recipe_items_recipe_idx` ON `recipe_items` (`recipe_id`);--> statement-breakpoint
CREATE TABLE `recipes` (
	`id` text PRIMARY KEY NOT NULL,
	`kind` text NOT NULL,
	`name` text NOT NULL,
	`yield_g` real,
	`portions` integer,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `scan_queue` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` text NOT NULL,
	`date` text NOT NULL,
	`meal` text NOT NULL,
	`image_base64` text NOT NULL,
	`width` integer NOT NULL,
	`height` integer NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`error` text
);
