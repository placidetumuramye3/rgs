-- Additive extensions for the existing ruhuha_green_star MySQL database.
-- Apply once after backing up the database. Existing rows are retained.

ALTER TABLE guardians
  ADD COLUMN user_id BIGINT UNSIGNED NULL,
  ADD UNIQUE KEY uq_guardians_user_id (user_id),
  ADD CONSTRAINT fk_guardians_user FOREIGN KEY (user_id)
    REFERENCES users (id) ON DELETE SET NULL;

CREATE TABLE permissions (
  id SMALLINT UNSIGNED NOT NULL AUTO_INCREMENT,
  permission_key VARCHAR(100) NOT NULL,
  description VARCHAR(255) NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_permissions_key (permission_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE role_permissions (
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

CREATE TABLE timetable_entries (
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

CREATE TABLE notifications (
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

CREATE TABLE homework_assignments (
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

CREATE TABLE homework_submissions (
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

CREATE TABLE boarding_welfare_records (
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
