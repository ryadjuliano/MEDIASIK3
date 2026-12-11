-- Phone-OTP users (via Firebase exchange) have no email/password, unlike the
-- legacy email/password register/login flow that's still kept for compatibility.
ALTER TABLE tbl_users MODIFY email TEXT NULL, MODIFY password VARCHAR(255) NULL;
