CREATE TABLE `adoptable_dogs` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`establishment_id` integer NOT NULL,
	`name` text NOT NULL,
	`photo_url` text NOT NULL,
	`breed` text,
	`gender` text DEFAULT 'unknown' NOT NULL,
	`age` text,
	`description` text,
	`status` text DEFAULT 'available' NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`establishment_id`) REFERENCES `establishments`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "adoptable_dogs_status_valid" CHECK("adoptable_dogs"."status" in ('available', 'adopted')),
	CONSTRAINT "adoptable_dogs_gender_valid" CHECK("adoptable_dogs"."gender" in ('male', 'female', 'unknown'))
);
--> statement-breakpoint
CREATE INDEX `adoptable_dogs_establishment_idx` ON `adoptable_dogs` (`establishment_id`);--> statement-breakpoint
ALTER TABLE `submissions` ADD `establishment_id` integer REFERENCES establishments(id) ON DELETE cascade;--> statement-breakpoint
ALTER TABLE `submissions` ADD `adoptable_dog_id` integer REFERENCES adoptable_dogs(id) ON DELETE cascade;