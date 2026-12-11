-- MediasiK3 full schema migration.
-- Extends existing tables (tbl_users, tbl_threats, tbl_categories) in place
-- since they already hold real data; tables that were scaffolded with zero
-- rows (tbl_attendance, tbl_report) are dropped and recreated with the
-- corrected shape the frontend actually needs. Everything else is new.

-- ── Users: add role/status/firebase link for phone-OTP auth ────────────────
ALTER TABLE tbl_users
  ADD COLUMN role VARCHAR(20) NOT NULL DEFAULT 'welder' AFTER phone,
  ADD COLUMN account_status VARCHAR(20) NOT NULL DEFAULT 'active' AFTER role,
  ADD COLUMN firebase_uid VARCHAR(128) NULL UNIQUE AFTER account_status,
  ADD COLUMN avatar_url TEXT NULL AFTER firebase_uid;

CREATE TABLE tbl_refresh_tokens (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  token VARCHAR(512) NOT NULL,
  expires_at DATETIME NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES tbl_users(id) ON DELETE CASCADE
);

CREATE TABLE tbl_notification_settings (
  user_id INT PRIMARY KEY,
  sos_alerts TINYINT(1) NOT NULL DEFAULT 1,
  briefing_reminders TINYINT(1) NOT NULL DEFAULT 1,
  attendance_reminders TINYINT(1) NOT NULL DEFAULT 1,
  chat_messages TINYINT(1) NOT NULL DEFAULT 1,
  regulation_updates TINYINT(1) NOT NULL DEFAULT 1,
  FOREIGN KEY (user_id) REFERENCES tbl_users(id) ON DELETE CASCADE
);

-- ── Attendance (was scaffolded with an unusable NOT NULL checkout_time) ────
DROP TABLE IF EXISTS tbl_attendance;
CREATE TABLE tbl_attendance (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  attendance_date DATE NOT NULL,
  checkin_time DATETIME NULL,
  checkin_lat DECIMAL(10,7) NULL,
  checkin_lng DECIMAL(10,7) NULL,
  checkin_accuracy DECIMAL(6,2) NULL,
  checkin_image TEXT NULL,
  checkout_time DATETIME NULL,
  checkout_lat DECIMAL(10,7) NULL,
  checkout_lng DECIMAL(10,7) NULL,
  checkout_accuracy DECIMAL(6,2) NULL,
  checkout_image TEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_user_date (user_id, attendance_date),
  FOREIGN KEY (user_id) REFERENCES tbl_users(id) ON DELETE CASCADE
);

CREATE TABLE tbl_apd_checklist (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  checklist_date DATE NOT NULL,
  items JSON NOT NULL,
  is_complete TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_user_date (user_id, checklist_date),
  FOREIGN KEY (user_id) REFERENCES tbl_users(id) ON DELETE CASCADE
);

-- ── SOS ──────────────────────────────────────────────────────────────────
CREATE TABLE tbl_sos (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  lat DECIMAL(10,7) NOT NULL,
  lng DECIMAL(10,7) NOT NULL,
  accuracy DECIMAL(6,2) NULL,
  note TEXT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'active',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  resolved_at DATETIME NULL,
  FOREIGN KEY (user_id) REFERENCES tbl_users(id) ON DELETE CASCADE
);

CREATE TABLE tbl_sos_timeline (
  id INT AUTO_INCREMENT PRIMARY KEY,
  sos_id INT NOT NULL,
  label VARCHAR(255) NOT NULL,
  icon VARCHAR(50) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (sos_id) REFERENCES tbl_sos(id) ON DELETE CASCADE
);

-- ── Incident (tbl_report existed with a `description DATETIME` bug and no
--    rows yet, so it's recreated rather than patched) ───────────────────────
DROP TABLE IF EXISTS tbl_report;
CREATE TABLE tbl_report (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  type_incident VARCHAR(50) NOT NULL,
  severity_level VARCHAR(20) NOT NULL,
  description TEXT NOT NULL,
  lat DECIMAL(10,7) NULL,
  lng DECIMAL(10,7) NULL,
  image_loc TEXT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'reported',
  time_incident DATETIME NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_by INT NULL,
  FOREIGN KEY (user_id) REFERENCES tbl_users(id) ON DELETE CASCADE
);

CREATE TABLE tbl_report_timeline (
  id INT AUTO_INCREMENT PRIMARY KEY,
  report_id INT NOT NULL,
  label VARCHAR(255) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (report_id) REFERENCES tbl_report(id) ON DELETE CASCADE
);

-- ── Education + Regulation share tbl_threats/tbl_categories, the same table
--    the old app's Information/Video/Regulasi screens already used ─────────
ALTER TABLE tbl_threats
  ADD COLUMN module VARCHAR(20) NOT NULL DEFAULT 'education' AFTER category_id,
  ADD COLUMN content_type VARCHAR(20) NOT NULL DEFAULT 'article' AFTER module,
  ADD COLUMN video_url TEXT NULL AFTER content_type,
  ADD COLUMN pdf_url TEXT NULL AFTER video_url,
  ADD COLUMN read_time INT NULL AFTER pdf_url,
  ADD COLUMN is_mandatory TINYINT(1) NOT NULL DEFAULT 0 AFTER read_time;

UPDATE tbl_threats t
  JOIN tbl_categories c ON c.id = t.category_id
  SET t.module = 'regulation'
  WHERE c.name LIKE '%Regulasi%';

CREATE TABLE tbl_content_reads (
  id INT AUTO_INCREMENT PRIMARY KEY,
  content_id INT NOT NULL,
  user_id INT NOT NULL,
  read_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_content_user (content_id, user_id),
  FOREIGN KEY (content_id) REFERENCES tbl_threats(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES tbl_users(id) ON DELETE CASCADE
);

CREATE TABLE tbl_content_bookmarks (
  id INT AUTO_INCREMENT PRIMARY KEY,
  content_id INT NOT NULL,
  user_id INT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_content_user (content_id, user_id),
  FOREIGN KEY (content_id) REFERENCES tbl_threats(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES tbl_users(id) ON DELETE CASCADE
);

-- ── Briefing ─────────────────────────────────────────────────────────────
CREATE TABLE tbl_briefings (
  id INT AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(255) NOT NULL,
  content LONGTEXT NULL,
  audio_url TEXT NULL,
  scheduled_at DATETIME NOT NULL,
  ends_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE tbl_briefing_acknowledgements (
  id INT AUTO_INCREMENT PRIMARY KEY,
  briefing_id INT NOT NULL,
  user_id INT NOT NULL,
  acknowledged_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_briefing_user (briefing_id, user_id),
  FOREIGN KEY (briefing_id) REFERENCES tbl_briefings(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES tbl_users(id) ON DELETE CASCADE
);

-- ── Quiz ─────────────────────────────────────────────────────────────────
CREATE TABLE tbl_quizzes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(255) NOT NULL,
  duration_seconds INT NOT NULL DEFAULT 300,
  prerequisite_id INT NULL,
  audience VARCHAR(20) NOT NULL DEFAULT 'all',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (prerequisite_id) REFERENCES tbl_quizzes(id) ON DELETE SET NULL
);

CREATE TABLE tbl_quiz_questions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  quiz_id INT NOT NULL,
  question_text TEXT NOT NULL,
  order_index INT NOT NULL DEFAULT 0,
  FOREIGN KEY (quiz_id) REFERENCES tbl_quizzes(id) ON DELETE CASCADE
);

CREATE TABLE tbl_quiz_options (
  id INT AUTO_INCREMENT PRIMARY KEY,
  question_id INT NOT NULL,
  option_text TEXT NOT NULL,
  is_correct TINYINT(1) NOT NULL DEFAULT 0,
  FOREIGN KEY (question_id) REFERENCES tbl_quiz_questions(id) ON DELETE CASCADE
);

CREATE TABLE tbl_quiz_results (
  id INT AUTO_INCREMENT PRIMARY KEY,
  quiz_id INT NOT NULL,
  user_id INT NOT NULL,
  score INT NOT NULL,
  correct_count INT NOT NULL,
  total INT NOT NULL,
  passed TINYINT(1) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (quiz_id) REFERENCES tbl_quizzes(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES tbl_users(id) ON DELETE CASCADE
);

-- ── Chat ─────────────────────────────────────────────────────────────────
CREATE TABLE tbl_conversations (
  id INT AUTO_INCREMENT PRIMARY KEY,
  conversation_type VARCHAR(10) NOT NULL DEFAULT 'direct',
  name VARCHAR(255) NULL,
  avatar TEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE tbl_conversation_members (
  id INT AUTO_INCREMENT PRIMARY KEY,
  conversation_id INT NOT NULL,
  user_id INT NOT NULL,
  last_read_at DATETIME NULL,
  UNIQUE KEY uniq_conversation_user (conversation_id, user_id),
  FOREIGN KEY (conversation_id) REFERENCES tbl_conversations(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES tbl_users(id) ON DELETE CASCADE
);

CREATE TABLE tbl_messages (
  id INT AUTO_INCREMENT PRIMARY KEY,
  conversation_id INT NOT NULL,
  sender_id INT NOT NULL,
  message_text TEXT NULL,
  image_uri TEXT NULL,
  lat DECIMAL(10,7) NULL,
  lng DECIMAL(10,7) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (conversation_id) REFERENCES tbl_conversations(id) ON DELETE CASCADE,
  FOREIGN KEY (sender_id) REFERENCES tbl_users(id) ON DELETE CASCADE
);

-- ── Marketplace ──────────────────────────────────────────────────────────
CREATE TABLE tbl_products (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  description TEXT NULL,
  price DECIMAL(12,2) NOT NULL,
  image TEXT NULL,
  recommended_for TEXT NULL,
  comparison_specs JSON NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE tbl_orders (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  total DECIMAL(12,2) NOT NULL,
  shipping_address TEXT NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'processing',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES tbl_users(id) ON DELETE CASCADE
);

CREATE TABLE tbl_order_items (
  id INT AUTO_INCREMENT PRIMARY KEY,
  order_id INT NOT NULL,
  product_id INT NULL,
  name VARCHAR(255) NOT NULL,
  price DECIMAL(12,2) NOT NULL,
  qty INT NOT NULL DEFAULT 1,
  FOREIGN KEY (order_id) REFERENCES tbl_orders(id) ON DELETE CASCADE,
  FOREIGN KEY (product_id) REFERENCES tbl_products(id) ON DELETE SET NULL
);
