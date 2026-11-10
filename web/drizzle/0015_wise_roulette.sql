CREATE TABLE `activityLog` (
	`id` text PRIMARY KEY NOT NULL,
	`userId` text NOT NULL,
	`date` text NOT NULL,
	`steps` integer NOT NULL,
	`activeCalories` integer,
	`source` text DEFAULT 'health_connect' NOT NULL,
	`syncedAt` integer NOT NULL,
	FOREIGN KEY (`userId`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `activityLog_userId_date_unique` ON `activityLog` (`userId`,`date`);--> statement-breakpoint
CREATE TABLE `mealPreset` (
	`id` text PRIMARY KEY NOT NULL,
	`userId` text NOT NULL,
	`name` text NOT NULL,
	`descriptionText` text NOT NULL,
	`ingredientsJson` text,
	`createdAt` integer NOT NULL,
	`lastUsedAt` integer NOT NULL,
	FOREIGN KEY (`userId`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `mealPreset_userId_lastUsedAt_idx` ON `mealPreset` (`userId`,`lastUsedAt`);--> statement-breakpoint
CREATE TABLE `sunLog` (
	`id` text PRIMARY KEY NOT NULL,
	`userId` text NOT NULL,
	`date` text NOT NULL,
	`minutes` integer DEFAULT 15 NOT NULL,
	`createdAt` integer NOT NULL,
	FOREIGN KEY (`userId`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `sunLog_userId_date_unique` ON `sunLog` (`userId`,`date`);--> statement-breakpoint
ALTER TABLE `foodLog` ADD `vitaminB12Mcg` real;--> statement-breakpoint
ALTER TABLE `foodLog` ADD `vitaminDIu` real;--> statement-breakpoint
ALTER TABLE `foodLog` ADD `omega3AlaG` real;--> statement-breakpoint
ALTER TABLE `food` ADD `vitaminB12Per100g` real;--> statement-breakpoint
ALTER TABLE `food` ADD `vitaminDPer100g` real;--> statement-breakpoint
ALTER TABLE `food` ADD `omega3AlaPer100g` real;--> statement-breakpoint
ALTER TABLE `profile` ADD `showCompanion` integer DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `profile` ADD `syncToken` text;