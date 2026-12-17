CREATE TABLE `bodies` (
	`id` text PRIMARY KEY NOT NULL,
	`system_id` text NOT NULL,
	`slug` text NOT NULL,
	`parent_slug` text,
	`kind` text NOT NULL,
	`name` text NOT NULL,
	`position` integer NOT NULL,
	`radius_km` real NOT NULL,
	`mass_kg` real,
	`semi_major_axis_au` real,
	`period_days` real,
	`eccentricity` real,
	`data` text NOT NULL,
	FOREIGN KEY (`system_id`) REFERENCES `systems`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `bodies_system_idx` ON `bodies` (`system_id`,`position`);--> statement-breakpoint
CREATE INDEX `bodies_name_idx` ON `bodies` (`name`);--> statement-breakpoint
CREATE TABLE `sync_runs` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`source` text NOT NULL,
	`started_at` integer NOT NULL,
	`finished_at` integer,
	`status` text NOT NULL,
	`rows_fetched` integer,
	`systems_seen` integer,
	`systems_changed` integer,
	`error` text
);
--> statement-breakpoint
CREATE INDEX `sync_runs_source_idx` ON `sync_runs` (`source`,`started_at`);--> statement-breakpoint
CREATE TABLE `systems` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`source` text NOT NULL,
	`source_info` text NOT NULL,
	`ra_deg` real,
	`dec_deg` real,
	`distance_pc` real,
	`star_count` integer DEFAULT 1 NOT NULL,
	`planet_count` integer DEFAULT 0 NOT NULL,
	`moon_count` integer DEFAULT 0 NOT NULL,
	`spectral_type` text,
	`star_temp_k` real,
	`star_color` text DEFAULT '#ffffff' NOT NULL,
	`discovery_year` integer,
	`regions` text NOT NULL,
	`note` text,
	`hash` text NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `systems_name_idx` ON `systems` (`name`);--> statement-breakpoint
CREATE INDEX `systems_distance_idx` ON `systems` (`distance_pc`);--> statement-breakpoint
CREATE INDEX `systems_source_idx` ON `systems` (`source`);