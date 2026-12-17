-- Student account links and marks appeals for ruhuha_green_star.
-- Additive migration. Run after 20261123_results_processing.sql.

USE `ruhuha_green_star`;

CREATE TABLE IF NOT EXISTS `student_account_links` (
  `student_id` bigint(20) UNSIGNED NOT NULL,
  `user_id` bigint(20) UNSIGNED NOT NULL,
  `linked_by` bigint(20) UNSIGNED DEFAULT NULL,
  `linked_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`student_id`),
  UNIQUE KEY `uq_student_account_links_user` (`user_id`),
  KEY `idx_student_account_links_linked_by` (`linked_by`),
  CONSTRAINT `fk_student_account_links_student` FOREIGN KEY (`student_id`) REFERENCES `students` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_student_account_links_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_student_account_links_linked_by` FOREIGN KEY (`linked_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS `mark_appeal_windows` (
  `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT,
  `examination_id` bigint(20) UNSIGNED NOT NULL,
  `opens_at` datetime NOT NULL,
  `closes_at` datetime NOT NULL,
  `created_by` bigint(20) UNSIGNED DEFAULT NULL,
  `updated_by` bigint(20) UNSIGNED DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_mark_appeal_window_examination` (`examination_id`),
  KEY `idx_mark_appeal_window_dates` (`opens_at`, `closes_at`),
  CONSTRAINT `fk_mark_appeal_window_examination` FOREIGN KEY (`examination_id`) REFERENCES `examinations` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_mark_appeal_window_created_by` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_mark_appeal_window_updated_by` FOREIGN KEY (`updated_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `chk_mark_appeal_window_dates` CHECK (`closes_at` > `opens_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS `mark_appeals` (
  `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT,
  `mark_id` bigint(20) UNSIGNED NOT NULL,
  `student_id` bigint(20) UNSIGNED NOT NULL,
  `teacher_staff_id` bigint(20) UNSIGNED NOT NULL,
  `reason` varchar(2000) NOT NULL,
  `status` enum('teacher_review','admin_review','approved','rejected') NOT NULL DEFAULT 'teacher_review',
  `teacher_response` varchar(2000) DEFAULT NULL,
  `teacher_responded_by` bigint(20) UNSIGNED DEFAULT NULL,
  `teacher_responded_at` datetime DEFAULT NULL,
  `decision_note` varchar(2000) DEFAULT NULL,
  `decided_by` bigint(20) UNSIGNED DEFAULT NULL,
  `decided_at` datetime DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_mark_appeals_mark` (`mark_id`),
  KEY `idx_mark_appeals_student` (`student_id`, `created_at`),
  KEY `idx_mark_appeals_teacher_status` (`teacher_staff_id`, `status`, `created_at`),
  KEY `idx_mark_appeals_status` (`status`, `created_at`),
  KEY `idx_mark_appeals_teacher_responder` (`teacher_responded_by`),
  KEY `idx_mark_appeals_decider` (`decided_by`),
  CONSTRAINT `fk_mark_appeals_mark` FOREIGN KEY (`mark_id`) REFERENCES `marks` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_mark_appeals_student` FOREIGN KEY (`student_id`) REFERENCES `students` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_mark_appeals_teacher` FOREIGN KEY (`teacher_staff_id`) REFERENCES `staff` (`id`) ON DELETE RESTRICT,
  CONSTRAINT `fk_mark_appeals_teacher_responder` FOREIGN KEY (`teacher_responded_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_mark_appeals_decider` FOREIGN KEY (`decided_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
