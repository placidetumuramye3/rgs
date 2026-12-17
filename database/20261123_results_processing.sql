-- Results processing extension for ruhuha_green_star.
-- Existing student/mark data was confirmed empty before applying this schema.

ALTER TABLE classes
  ADD COLUMN smds_code_segment VARCHAR(10) NULL,
  ADD UNIQUE KEY uq_classes_smds_code_segment (smds_code_segment);

ALTER TABLE students
  ADD COLUMN smds_code VARCHAR(32) NULL,
  ADD COLUMN result_pin_hash VARCHAR(255) NULL,
  ADD COLUMN registration_year_id BIGINT UNSIGNED NULL,
  ADD COLUMN admission_class_id BIGINT UNSIGNED NULL,
  ADD UNIQUE KEY uq_students_smds_code (smds_code),
  ADD KEY idx_students_registration_year (registration_year_id),
  ADD KEY idx_students_admission_class (admission_class_id),
  ADD CONSTRAINT fk_students_registration_year FOREIGN KEY (registration_year_id)
    REFERENCES academic_years (id) ON DELETE RESTRICT,
  ADD CONSTRAINT fk_students_admission_class FOREIGN KEY (admission_class_id)
    REFERENCES classes (id) ON DELETE RESTRICT;

ALTER TABLE marks
  ADD COLUMN student_enrollment_id BIGINT UNSIGNED NOT NULL,
  ADD UNIQUE KEY uq_marks_enrollment_exam_subject (student_enrollment_id, exam_subject_id),
  ADD CONSTRAINT fk_marks_enrollment FOREIGN KEY (student_enrollment_id)
    REFERENCES student_enrollments (id) ON DELETE RESTRICT;

CREATE TABLE exam_subject_components (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  exam_subject_id BIGINT UNSIGNED NOT NULL,
  name VARCHAR(100) NOT NULL,
  max_marks DECIMAL(7,2) NOT NULL,
  weight_percent DECIMAL(5,2) NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  UNIQUE KEY uq_exam_component_name (exam_subject_id, name),
  CONSTRAINT fk_exam_component_subject FOREIGN KEY (exam_subject_id)
    REFERENCES exam_subjects (id) ON DELETE CASCADE,
  CONSTRAINT chk_exam_component_max CHECK (max_marks > 0),
  CONSTRAINT chk_exam_component_weight CHECK (weight_percent > 0 AND weight_percent <= 100)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE component_marks (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  component_id BIGINT UNSIGNED NOT NULL,
  student_enrollment_id BIGINT UNSIGNED NOT NULL,
  score DECIMAL(7,2) NOT NULL,
  entered_by BIGINT UNSIGNED NULL,
  entered_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_component_enrollment (component_id, student_enrollment_id),
  KEY idx_component_marks_entered_by (entered_by),
  CONSTRAINT fk_component_marks_component FOREIGN KEY (component_id)
    REFERENCES exam_subject_components (id) ON DELETE CASCADE,
  CONSTRAINT fk_component_marks_enrollment FOREIGN KEY (student_enrollment_id)
    REFERENCES student_enrollments (id) ON DELETE RESTRICT,
  CONSTRAINT fk_component_marks_user FOREIGN KEY (entered_by)
    REFERENCES users (id) ON DELETE SET NULL,
  CONSTRAINT chk_component_score CHECK (score >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE mark_submissions (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  exam_subject_id BIGINT UNSIGNED NOT NULL,
  teacher_staff_id BIGINT UNSIGNED NOT NULL,
  status ENUM('draft','submitted','approved','rejected','published') NOT NULL DEFAULT 'draft',
  submitted_at DATETIME NULL,
  reviewed_by BIGINT UNSIGNED NULL,
  reviewed_at DATETIME NULL,
  review_note VARCHAR(1000) NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_mark_submission_exam_subject (exam_subject_id),
  KEY idx_mark_submissions_teacher_status (teacher_staff_id, status),
  KEY idx_mark_submissions_reviewer (reviewed_by),
  CONSTRAINT fk_mark_submissions_exam_subject FOREIGN KEY (exam_subject_id)
    REFERENCES exam_subjects (id) ON DELETE CASCADE,
  CONSTRAINT fk_mark_submissions_teacher FOREIGN KEY (teacher_staff_id)
    REFERENCES staff (id) ON DELETE RESTRICT,
  CONSTRAINT fk_mark_submissions_reviewer FOREIGN KEY (reviewed_by)
    REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE grading_bands (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  academic_year_id BIGINT UNSIGNED NOT NULL,
  grade VARCHAR(20) NOT NULL,
  description VARCHAR(255) NOT NULL,
  minimum_percent DECIMAL(5,2) NOT NULL,
  maximum_percent DECIMAL(5,2) NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  UNIQUE KEY uq_grading_band_year_grade (academic_year_id, grade),
  KEY idx_grading_bands_year_range (academic_year_id, minimum_percent, maximum_percent),
  CONSTRAINT fk_grading_bands_year FOREIGN KEY (academic_year_id)
    REFERENCES academic_years (id) ON DELETE CASCADE,
  CONSTRAINT chk_grading_band_range CHECK (minimum_percent >= 0 AND maximum_percent <= 100 AND maximum_percent >= minimum_percent)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE class_term_publications (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  class_id BIGINT UNSIGNED NOT NULL,
  term_id BIGINT UNSIGNED NOT NULL,
  status ENUM('unpublished','published') NOT NULL DEFAULT 'unpublished',
  ranking_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  ranking_tie_method ENUM('competition') NOT NULL DEFAULT 'competition',
  published_by BIGINT UNSIGNED NULL,
  published_at DATETIME NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_class_term_publication (class_id, term_id),
  KEY idx_class_term_publication_user (published_by),
  CONSTRAINT fk_class_term_publication_class FOREIGN KEY (class_id)
    REFERENCES classes (id) ON DELETE RESTRICT,
  CONSTRAINT fk_class_term_publication_term FOREIGN KEY (term_id)
    REFERENCES terms (id) ON DELETE RESTRICT,
  CONSTRAINT fk_class_term_publication_user FOREIGN KEY (published_by)
    REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE student_promotion_history (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  student_id BIGINT UNSIGNED NOT NULL,
  academic_year_id BIGINT UNSIGNED NOT NULL,
  previous_class_id BIGINT UNSIGNED NULL,
  new_class_id BIGINT UNSIGNED NULL,
  decision ENUM('promoted','repeated','transferred','withdrawn','graduated') NOT NULL,
  decided_by BIGINT UNSIGNED NULL,
  decided_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  notes VARCHAR(1000) NULL,
  PRIMARY KEY (id),
  KEY idx_promotion_student_year (student_id, academic_year_id),
  KEY idx_promotion_decider (decided_by),
  CONSTRAINT fk_promotion_student FOREIGN KEY (student_id)
    REFERENCES students (id) ON DELETE RESTRICT,
  CONSTRAINT fk_promotion_year FOREIGN KEY (academic_year_id)
    REFERENCES academic_years (id) ON DELETE RESTRICT,
  CONSTRAINT fk_promotion_previous_class FOREIGN KEY (previous_class_id)
    REFERENCES classes (id) ON DELETE SET NULL,
  CONSTRAINT fk_promotion_new_class FOREIGN KEY (new_class_id)
    REFERENCES classes (id) ON DELETE SET NULL,
  CONSTRAINT fk_promotion_decider FOREIGN KEY (decided_by)
    REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
