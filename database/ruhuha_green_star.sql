-- Repeat-safe results schema upgrade for the existing ruhuha_green_star database.
-- Import this file in phpMyAdmin while ruhuha_green_star is selected.
-- This is an additive upgrade, not a full database dump.

USE `ruhuha_green_star`;

ALTER TABLE `guardians`
  ADD COLUMN IF NOT EXISTS `user_id` bigint(20) UNSIGNED DEFAULT NULL,
  ADD UNIQUE INDEX IF NOT EXISTS `uq_guardians_user_id` (`user_id`);

ALTER TABLE `classes`
  ADD COLUMN IF NOT EXISTS `smds_code_segment` varchar(10) DEFAULT NULL,
  ADD UNIQUE INDEX IF NOT EXISTS `uq_classes_smds_code_segment` (`smds_code_segment`);

ALTER TABLE `students`
  ADD COLUMN IF NOT EXISTS `smds_code` varchar(32) DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `result_pin_hash` varchar(255) DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `registration_year_id` bigint(20) UNSIGNED DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `admission_class_id` bigint(20) UNSIGNED DEFAULT NULL,
  ADD UNIQUE INDEX IF NOT EXISTS `uq_students_smds_code` (`smds_code`),
  ADD INDEX IF NOT EXISTS `idx_students_registration_year` (`registration_year_id`),
  ADD INDEX IF NOT EXISTS `idx_students_admission_class` (`admission_class_id`);

ALTER TABLE `marks`
  ADD COLUMN IF NOT EXISTS `student_enrollment_id` bigint(20) UNSIGNED DEFAULT NULL,
  ADD UNIQUE INDEX IF NOT EXISTS `uq_marks_enrollment_exam_subject` (`student_enrollment_id`, `exam_subject_id`);

UPDATE `marks` m
INNER JOIN `exam_subjects` es ON es.id = m.exam_subject_id
INNER JOIN `examinations` ex ON ex.id = es.examination_id
INNER JOIN `terms` t ON t.id = ex.term_id
INNER JOIN `class_subjects` cs ON cs.id = es.class_subject_id AND cs.academic_year_id = t.academic_year_id
INNER JOIN `student_enrollments` e
  ON e.student_id = m.student_id
 AND e.class_id = cs.class_id
 AND e.academic_year_id = cs.academic_year_id
SET m.student_enrollment_id = e.id
WHERE m.student_enrollment_id IS NULL;

CREATE TABLE IF NOT EXISTS `exam_subject_components` (
  `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT,
  `exam_subject_id` bigint(20) UNSIGNED NOT NULL,
  `name` varchar(100) NOT NULL,
  `max_marks` decimal(7,2) NOT NULL,
  `weight_percent` decimal(5,2) NOT NULL,
  `sort_order` int(11) NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_exam_component_name` (`exam_subject_id`, `name`),
  CONSTRAINT `fk_exam_component_subject` FOREIGN KEY (`exam_subject_id`) REFERENCES `exam_subjects` (`id`) ON DELETE CASCADE,
  CONSTRAINT `chk_exam_component_max` CHECK (`max_marks` > 0),
  CONSTRAINT `chk_exam_component_weight` CHECK (`weight_percent` > 0 AND `weight_percent` <= 100)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;




CREATE TABLE IF NOT EXISTS `component_marks` (
  `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT,
  `component_id` bigint(20) UNSIGNED NOT NULL,
  `student_enrollment_id` bigint(20) UNSIGNED NOT NULL,
  `score` decimal(7,2) NOT NULL,
  `entered_by` bigint(20) UNSIGNED DEFAULT NULL,
  `entered_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_component_enrollment` (`component_id`, `student_enrollment_id`),
  KEY `idx_component_marks_entered_by` (`entered_by`),
  CONSTRAINT `fk_component_marks_component` FOREIGN KEY (`component_id`) REFERENCES `exam_subject_components` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_component_marks_enrollment` FOREIGN KEY (`student_enrollment_id`) REFERENCES `student_enrollments` (`id`) ON DELETE RESTRICT,
  CONSTRAINT `fk_component_marks_user` FOREIGN KEY (`entered_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `chk_component_score` CHECK (`score` >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS `mark_submissions` (
  `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT,
  `exam_subject_id` bigint(20) UNSIGNED NOT NULL,
  `teacher_staff_id` bigint(20) UNSIGNED NOT NULL,
  `status` enum('draft','submitted','approved','rejected','published') NOT NULL DEFAULT 'draft',
  `submitted_at` datetime DEFAULT NULL,
  `reviewed_by` bigint(20) UNSIGNED DEFAULT NULL,
  `reviewed_at` datetime DEFAULT NULL,
  `review_note` varchar(1000) DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_mark_submission_exam_subject` (`exam_subject_id`),
  KEY `idx_mark_submissions_teacher_status` (`teacher_staff_id`, `status`),
  KEY `idx_mark_submissions_reviewer` (`reviewed_by`),
  CONSTRAINT `fk_mark_submissions_exam_subject` FOREIGN KEY (`exam_subject_id`) REFERENCES `exam_subjects` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_mark_submissions_teacher` FOREIGN KEY (`teacher_staff_id`) REFERENCES `staff` (`id`) ON DELETE RESTRICT,
  CONSTRAINT `fk_mark_submissions_reviewer` FOREIGN KEY (`reviewed_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS permissions (
  id SMALLINT UNSIGNED NOT NULL AUTO_INCREMENT,
  permission_key VARCHAR(100) NOT NULL,
  description VARCHAR(255) NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_permissions_key (permission_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS role_permissions (
  role_id SMALLINT UNSIGNED NOT NULL,
  permission_id SMALLINT UNSIGNED NOT NULL,
  assigned_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (role_id, permission_id),
  KEY idx_role_permissions_permission (permission_id),
  CONSTRAINT fk_role_permissions_role FOREIGN KEY (role_id)
    REFERENCES roles (id) ON DELETE CASCADE,
  CONSTRAINT fk_role_permissions_permission FOREIGN KEY (permission_id)
    REFERENCES permissions (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS timetable_entries (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  class_subject_id BIGINT UNSIGNED NOT NULL,
  day_of_week TINYINT UNSIGNED NOT NULL,
  starts_at TIME NOT NULL,
  ends_at TIME NOT NULL,
  room VARCHAR(100) NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_timetable_subject_slot (class_subject_id, day_of_week, starts_at),
  CONSTRAINT fk_timetable_class_subject FOREIGN KEY (class_subject_id)
    REFERENCES class_subjects (id) ON DELETE CASCADE,
  CONSTRAINT chk_timetable_day CHECK (day_of_week BETWEEN 1 AND 7),
  CONSTRAINT chk_timetable_time CHECK (ends_at > starts_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS notifications (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NOT NULL,
  title VARCHAR(180) NOT NULL,
  body TEXT NOT NULL,
  read_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_notifications_user_created (user_id, created_at),
  CONSTRAINT fk_notifications_user FOREIGN KEY (user_id)
    REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS homework_assignments (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  class_subject_id BIGINT UNSIGNED NOT NULL,
  teacher_staff_id BIGINT UNSIGNED NOT NULL,
  title VARCHAR(220) NOT NULL,
  description TEXT NULL,
  due_date DATE NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_homework_assignments_teacher (teacher_staff_id),
  KEY idx_homework_assignments_due (due_date),
  CONSTRAINT fk_homework_assignments_class_subject FOREIGN KEY (class_subject_id)
    REFERENCES class_subjects (id) ON DELETE CASCADE,
  CONSTRAINT fk_homework_assignments_teacher FOREIGN KEY (teacher_staff_id)
    REFERENCES staff (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS homework_submissions (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  homework_assignment_id BIGINT UNSIGNED NOT NULL,
  student_id BIGINT UNSIGNED NOT NULL,
  submission_text TEXT NULL,
  attachment_url VARCHAR(500) NULL,
  submitted_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  status ENUM('submitted','late','reviewed') NOT NULL DEFAULT 'submitted',
  score DECIMAL(7,2) NULL,
  feedback VARCHAR(1000) NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_homework_submission_student (homework_assignment_id, student_id),
  KEY idx_homework_submissions_student (student_id),
  CONSTRAINT fk_homework_submissions_assignment FOREIGN KEY (homework_assignment_id)
    REFERENCES homework_assignments (id) ON DELETE CASCADE,
  CONSTRAINT fk_homework_submissions_student FOREIGN KEY (student_id)
    REFERENCES students (id) ON DELETE CASCADE,
  CONSTRAINT chk_homework_submission_score CHECK (score IS NULL OR score >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS boarding_welfare_records (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  student_id BIGINT UNSIGNED NOT NULL,
  recorded_by BIGINT UNSIGNED NULL,
  record_type ENUM('observation','incident') NOT NULL,
  title VARCHAR(180) NOT NULL,
  details TEXT NOT NULL,
  recorded_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  follow_up TEXT NULL,
  PRIMARY KEY (id),
  KEY idx_boarding_welfare_student_time (student_id, recorded_at),
  KEY idx_boarding_welfare_recorder (recorded_by),
  CONSTRAINT fk_boarding_welfare_student FOREIGN KEY (student_id)
    REFERENCES students (id) ON DELETE RESTRICT,
  CONSTRAINT fk_boarding_welfare_recorder FOREIGN KEY (recorded_by)
    REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


CREATE TABLE IF NOT EXISTS `grading_bands` (
  `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT,
  `academic_year_id` bigint(20) UNSIGNED NOT NULL,
  `grade` varchar(20) NOT NULL,
  `description` varchar(255) NOT NULL,
  `minimum_percent` decimal(5,2) NOT NULL,
  `maximum_percent` decimal(5,2) NOT NULL,
  `sort_order` int(11) NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_grading_band_year_grade` (`academic_year_id`, `grade`),
  KEY `idx_grading_bands_year_range` (`academic_year_id`, `minimum_percent`, `maximum_percent`),
  CONSTRAINT `fk_grading_bands_year` FOREIGN KEY (`academic_year_id`) REFERENCES `academic_years` (`id`) ON DELETE CASCADE,
  CONSTRAINT `chk_grading_band_range` CHECK (`minimum_percent` >= 0 AND `maximum_percent` <= 100 AND `maximum_percent` >= `minimum_percent`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS `class_term_publications` (
  `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT,
  `class_id` bigint(20) UNSIGNED NOT NULL,
  `term_id` bigint(20) UNSIGNED NOT NULL,
  `status` enum('unpublished','published') NOT NULL DEFAULT 'unpublished',
  `ranking_enabled` tinyint(1) NOT NULL DEFAULT 0,
  `ranking_tie_method` enum('competition') NOT NULL DEFAULT 'competition',
  `published_by` bigint(20) UNSIGNED DEFAULT NULL,
  `published_at` datetime DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_class_term_publication` (`class_id`, `term_id`),
  KEY `idx_class_term_publication_user` (`published_by`),
  CONSTRAINT `fk_class_term_publication_class` FOREIGN KEY (`class_id`) REFERENCES `classes` (`id`) ON DELETE RESTRICT,
  CONSTRAINT `fk_class_term_publication_term` FOREIGN KEY (`term_id`) REFERENCES `terms` (`id`) ON DELETE RESTRICT,
  CONSTRAINT `fk_class_term_publication_user` FOREIGN KEY (`published_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS `student_promotion_history` (
  `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT,
  `student_id` bigint(20) UNSIGNED NOT NULL,
  `academic_year_id` bigint(20) UNSIGNED NOT NULL,
  `previous_class_id` bigint(20) UNSIGNED DEFAULT NULL,
  `new_class_id` bigint(20) UNSIGNED DEFAULT NULL,
  `decision` enum('promoted','repeated','transferred','withdrawn','graduated') NOT NULL,
  `decided_by` bigint(20) UNSIGNED DEFAULT NULL,
  `decided_at` datetime NOT NULL DEFAULT current_timestamp(),
  `notes` varchar(1000) DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_promotion_student_year` (`student_id`, `academic_year_id`),
  KEY `idx_promotion_decider` (`decided_by`),
  CONSTRAINT `fk_promotion_student` FOREIGN KEY (`student_id`) REFERENCES `students` (`id`) ON DELETE RESTRICT,
  CONSTRAINT `fk_promotion_year` FOREIGN KEY (`academic_year_id`) REFERENCES `academic_years` (`id`) ON DELETE RESTRICT,
  CONSTRAINT `fk_promotion_previous_class` FOREIGN KEY (`previous_class_id`) REFERENCES `classes` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_promotion_new_class` FOREIGN KEY (`new_class_id`) REFERENCES `classes` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_promotion_decider` FOREIGN KEY (`decided_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

DELIMITER $$
DROP PROCEDURE IF EXISTS `ruhuha_add_results_foreign_keys`$$
CREATE PROCEDURE `ruhuha_add_results_foreign_keys`()
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.REFERENTIAL_CONSTRAINTS WHERE CONSTRAINT_SCHEMA = DATABASE() AND CONSTRAINT_NAME = 'fk_guardians_user') THEN
    ALTER TABLE `guardians` ADD CONSTRAINT `fk_guardians_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.REFERENTIAL_CONSTRAINTS WHERE CONSTRAINT_SCHEMA = DATABASE() AND CONSTRAINT_NAME = 'fk_students_registration_year') THEN
    ALTER TABLE `students` ADD CONSTRAINT `fk_students_registration_year` FOREIGN KEY (`registration_year_id`) REFERENCES `academic_years` (`id`) ON DELETE RESTRICT;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.REFERENTIAL_CONSTRAINTS WHERE CONSTRAINT_SCHEMA = DATABASE() AND CONSTRAINT_NAME = 'fk_students_admission_class') THEN
    ALTER TABLE `students` ADD CONSTRAINT `fk_students_admission_class` FOREIGN KEY (`admission_class_id`) REFERENCES `classes` (`id`) ON DELETE RESTRICT;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.REFERENTIAL_CONSTRAINTS WHERE CONSTRAINT_SCHEMA = DATABASE() AND CONSTRAINT_NAME = 'fk_marks_enrollment') THEN
    ALTER TABLE `marks` ADD CONSTRAINT `fk_marks_enrollment` FOREIGN KEY (`student_enrollment_id`) REFERENCES `student_enrollments` (`id`) ON DELETE RESTRICT;
  END IF;
END$$
CALL `ruhuha_add_results_foreign_keys`()$$
DROP PROCEDURE `ruhuha_add_results_foreign_keys`$$
DELIMITER ;

-- If older marks could not be matched to an enrollment, review those rows before
-- making marks.student_enrollment_id NOT NULL. The current school database has none.
