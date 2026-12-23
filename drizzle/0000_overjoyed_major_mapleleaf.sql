CREATE TABLE `dogs` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`tag_number` text,
	`internal_id` text,
	`photo_url` text NOT NULL,
	`breed` text,
	`description` text,
	`gender` text DEFAULT 'unknown' NOT NULL,
	`temperament` text,
	`health` text,
	`comments` text,
	`lat` real NOT NULL,
	`lng` real NOT NULL,
	`area_name` text,
	`last_seen_at` integer NOT NULL,
	`status` text DEFAULT 'active' NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	CONSTRAINT "dogs_has_identifier" CHECK("dogs"."tag_number" is not null or "dogs"."internal_id" is not null),
	CONSTRAINT "dogs_status_valid" CHECK("dogs"."status" in ('active', 'adopted', 'deceased')),
	CONSTRAINT "dogs_gender_valid" CHECK("dogs"."gender" in ('male', 'female', 'unknown')),
	CONSTRAINT "dogs_coordinates_valid" CHECK("dogs"."lat" between -90 and 90 and "dogs"."lng" between -180 and 180)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `dogs_tag_number_unique` ON `dogs` (`tag_number`);--> statement-breakpoint
CREATE UNIQUE INDEX `dogs_internal_id_unique` ON `dogs` (`internal_id`);--> statement-breakpoint
CREATE INDEX `dogs_status_idx` ON `dogs` (`status`);--> statement-breakpoint
CREATE TABLE `establishments` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`type` text NOT NULL,
	`name` text NOT NULL,
	`photo_url` text,
	`description` text,
	`address` text NOT NULL,
	`lat` real NOT NULL,
	`lng` real NOT NULL,
	`phone` text,
	`website` text,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	CONSTRAINT "establishments_type_valid" CHECK("establishments"."type" in ('vet', 'petshop', 'adoption')),
	CONSTRAINT "establishments_coordinates_valid" CHECK("establishments"."lat" between -90 and 90 and "establishments"."lng" between -180 and 180)
);
--> statement-breakpoint
CREATE INDEX `establishments_type_idx` ON `establishments` (`type`);--> statement-breakpoint
CREATE TABLE `place_searches` (
	`key` text PRIMARY KEY NOT NULL,
	`results` text NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `rate_limits` (
	`key` text PRIMARY KEY NOT NULL,
	`count` integer NOT NULL,
	`resets_at` integer NOT NULL
);
