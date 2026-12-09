-- 002_communication_score.sql : score how clearly each answer is explained, next to the technical score
ALTER TABLE interview_questions
  ADD COLUMN communication_score  TINYINT UNSIGNED NULL COMMENT '0-10, clarity and structure of the answer' AFTER score,
  ADD COLUMN communication_remark TEXT NULL AFTER remark;

ALTER TABLE interviews
  ADD COLUMN overall_communication DECIMAL(4,1) NULL COMMENT 'Average communication score out of 10' AFTER overall_score;
