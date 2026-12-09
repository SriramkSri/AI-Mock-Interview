-- 001_init.sql : initial schema

CREATE TABLE IF NOT EXISTS users (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name        VARCHAR(100) NULL,
  email       VARCHAR(255) NULL,
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS interviews (
  id                 INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id            INT UNSIGNED NULL,
  role               VARCHAR(100) NOT NULL,
  language           VARCHAR(100) NOT NULL,
  experience         VARCHAR(20)  NOT NULL,
  total_questions    SMALLINT UNSIGNED NOT NULL,
  status             ENUM('in_progress', 'completed') NOT NULL DEFAULT 'in_progress',
  overall_score      DECIMAL(4,1) NULL COMMENT 'Average score out of 10',
  question_provider  VARCHAR(32) NULL COMMENT 'LLM provider that generated the questions',
  created_at         TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  completed_at       TIMESTAMP NULL,
  PRIMARY KEY (id),
  KEY idx_interviews_user (user_id),
  CONSTRAINT fk_interviews_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS interview_questions (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  interview_id  INT UNSIGNED NOT NULL,
  order_no      SMALLINT UNSIGNED NOT NULL,
  topic         VARCHAR(100) NULL,
  question      TEXT NOT NULL,
  answer        TEXT NULL,
  score         TINYINT UNSIGNED NULL COMMENT '0-10',
  remark        TEXT NULL,
  ideal_answer  TEXT NULL,
  provider      VARCHAR(32) NULL COMMENT 'LLM provider that evaluated this answer',
  answered_at   TIMESTAMP NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_interview_order (interview_id, order_no),
  CONSTRAINT fk_questions_interview FOREIGN KEY (interview_id) REFERENCES interviews (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
