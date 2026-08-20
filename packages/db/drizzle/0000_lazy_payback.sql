CREATE TABLE `attendance_records` (
	`id` varchar(64) NOT NULL,
	`user_id` varchar(64) NOT NULL,
	`session_id` varchar(64) NOT NULL,
	`has_voted` boolean NOT NULL DEFAULT false,
	CONSTRAINT `attendance_records_id` PRIMARY KEY(`id`),
	CONSTRAINT `uid_attendance_user_session` UNIQUE(`user_id`,`session_id`)
);
--> statement-breakpoint
CREATE TABLE `audit_logs` (
	`id` varchar(64) NOT NULL,
	`user_id` varchar(64) NOT NULL,
	`action` varchar(100) NOT NULL,
	`target_id` varchar(64) NOT NULL,
	`old_value` text,
	`new_value` text,
	`ip_address` varchar(45) NOT NULL,
	`user_agent` varchar(500) NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `audit_logs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `candidates` (
	`id` varchar(64) NOT NULL,
	`name` varchar(255) NOT NULL,
	`nim` varchar(20) NOT NULL,
	`vision` text NOT NULL,
	`mission` text NOT NULL,
	`photo_url` varchar(500),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `candidates_id` PRIMARY KEY(`id`),
	CONSTRAINT `candidates_nim_unique` UNIQUE(`nim`)
);
--> statement-breakpoint
CREATE TABLE `qr_codes` (
	`token` varchar(64) NOT NULL,
	`voting_token` varchar(64) NOT NULL,
	`user_id` varchar(64) NOT NULL,
	`session_id` varchar(64) NOT NULL,
	`is_used` boolean NOT NULL DEFAULT false,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`expires_at` timestamp NOT NULL,
	CONSTRAINT `qr_codes_token` PRIMARY KEY(`token`),
	CONSTRAINT `uid_user_session` UNIQUE(`user_id`,`session_id`)
);
--> statement-breakpoint
CREATE TABLE `temporary_voting_sessions` (
	`voting_token` varchar(64) NOT NULL,
	`qr_token` varchar(64) NOT NULL,
	`session_id` varchar(64) NOT NULL,
	`user_id` varchar(64) NOT NULL,
	`is_used` boolean NOT NULL DEFAULT false,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`expires_at` timestamp NOT NULL,
	CONSTRAINT `temporary_voting_sessions_voting_token` PRIMARY KEY(`voting_token`)
);
--> statement-breakpoint
CREATE TABLE `token_blacklists` (
	`jti` varchar(64) NOT NULL,
	`user_id` varchar(64) NOT NULL,
	`expires_at` timestamp NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `token_blacklists_jti` PRIMARY KEY(`jti`)
);
--> statement-breakpoint
CREATE TABLE `users` (
	`id` varchar(64) NOT NULL,
	`google_id` varchar(255) NOT NULL,
	`name` varchar(255) NOT NULL,
	`email` varchar(255) NOT NULL,
	`nim` varchar(20) NOT NULL,
	`role` enum('ADMIN','COMMITTEE','PARTICIPANT') NOT NULL DEFAULT 'PARTICIPANT',
	`profile_picture` varchar(500),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `users_id` PRIMARY KEY(`id`),
	CONSTRAINT `users_google_id_unique` UNIQUE(`google_id`),
	CONSTRAINT `users_nim_unique` UNIQUE(`nim`)
);
--> statement-breakpoint
CREATE TABLE `vote_records` (
	`id` varchar(64) NOT NULL,
	`session_id` varchar(64) NOT NULL,
	`candidate_id` varchar(64) NOT NULL,
	`qr_token` varchar(64) NOT NULL,
	`voting_token` varchar(64) NOT NULL,
	`voted_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `vote_records_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `voting_sessions` (
	`id` varchar(64) NOT NULL,
	`start_time` timestamp NOT NULL,
	`end_time` timestamp NOT NULL,
	`is_active` boolean NOT NULL DEFAULT true,
	`is_published` boolean NOT NULL DEFAULT false,
	`published_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `voting_sessions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `attendance_records` ADD CONSTRAINT `attendance_records_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `attendance_records` ADD CONSTRAINT `attendance_records_session_id_voting_sessions_id_fk` FOREIGN KEY (`session_id`) REFERENCES `voting_sessions`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `audit_logs` ADD CONSTRAINT `audit_logs_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `qr_codes` ADD CONSTRAINT `qr_codes_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `qr_codes` ADD CONSTRAINT `qr_codes_session_id_voting_sessions_id_fk` FOREIGN KEY (`session_id`) REFERENCES `voting_sessions`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `temporary_voting_sessions` ADD CONSTRAINT `temporary_voting_sessions_qr_token_qr_codes_token_fk` FOREIGN KEY (`qr_token`) REFERENCES `qr_codes`(`token`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `temporary_voting_sessions` ADD CONSTRAINT `temporary_voting_sessions_session_id_voting_sessions_id_fk` FOREIGN KEY (`session_id`) REFERENCES `voting_sessions`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `temporary_voting_sessions` ADD CONSTRAINT `temporary_voting_sessions_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `token_blacklists` ADD CONSTRAINT `token_blacklists_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `vote_records` ADD CONSTRAINT `vote_records_session_id_voting_sessions_id_fk` FOREIGN KEY (`session_id`) REFERENCES `voting_sessions`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `vote_records` ADD CONSTRAINT `vote_records_candidate_id_candidates_id_fk` FOREIGN KEY (`candidate_id`) REFERENCES `candidates`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_attendance_status` ON `attendance_records` (`user_id`,`session_id`,`has_voted`);--> statement-breakpoint
CREATE INDEX `idx_candidate_lookup` ON `candidates` (`name`,`nim`);--> statement-breakpoint
CREATE INDEX `idx_qr_token_status` ON `qr_codes` (`token`,`is_used`,`expires_at`);--> statement-breakpoint
CREATE INDEX `idx_temp_token` ON `temporary_voting_sessions` (`voting_token`,`is_used`,`expires_at`);--> statement-breakpoint
CREATE INDEX `idx_user_lookup` ON `users` (`google_id`,`email`,`nim`,`role`);--> statement-breakpoint
CREATE INDEX `idx_votes_candidate_session` ON `vote_records` (`session_id`,`candidate_id`);--> statement-breakpoint
CREATE INDEX `idx_session_status` ON `voting_sessions` (`is_active`,`is_published`,`start_time`,`end_time`);