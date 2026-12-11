-- Backfills the DDL for tbl_device_tokens, which was already relied on by
-- src/controllers/profileController.js (registerDeviceToken) and
-- src/utils/pushNotifications.js (sendPushToUsers) but had no migration
-- checked into this repo — the table only existed in the running DB.
CREATE TABLE IF NOT EXISTS tbl_device_tokens (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  fcm_token VARCHAR(255) NOT NULL,
  platform VARCHAR(20) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_device_tokens_fcm_token (fcm_token),
  FOREIGN KEY (user_id) REFERENCES tbl_users(id) ON DELETE CASCADE
);
