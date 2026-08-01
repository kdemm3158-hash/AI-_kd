CREATE TABLE `conversations` (
	`id` text PRIMARY KEY NOT NULL,
	`customer_name` text NOT NULL,
	`order_id` text,
	`intent` text NOT NULL,
	`status` text NOT NULL,
	`sentiment` text NOT NULL,
	`summary` text NOT NULL,
	`messages_json` text NOT NULL,
	`traces_json` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `knowledge` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`category` text NOT NULL,
	`content` text NOT NULL,
	`version` text NOT NULL,
	`status` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `service_requests` (
	`preview_token` text PRIMARY KEY NOT NULL,
	`request_id` text,
	`order_id` text NOT NULL,
	`issue` text NOT NULL,
	`resolution` text NOT NULL,
	`payload_json` text NOT NULL,
	`status` text NOT NULL,
	`created_at` text NOT NULL,
	`confirmed_at` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `service_requests_request_id_unique` ON `service_requests` (`request_id`);