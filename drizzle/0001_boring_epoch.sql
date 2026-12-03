CREATE TABLE `auth_limits` (
	`key` text PRIMARY KEY NOT NULL,
	`expires_at` integer NOT NULL,
	`attempts` integer NOT NULL
);
