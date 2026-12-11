-- Adds a company entity so HSE users can group welders under contractor
-- companies they manage (e.g. "PT A", "PT B"), and gate attendance check-in
-- on a welder actually being assigned to one.
CREATE TABLE tbl_companies (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  hse_id INT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_company_per_hse (hse_id, name),
  FOREIGN KEY (hse_id) REFERENCES tbl_users(id) ON DELETE CASCADE
);

ALTER TABLE tbl_users
  ADD COLUMN company_id INT NULL AFTER role,
  ADD CONSTRAINT fk_users_company FOREIGN KEY (company_id) REFERENCES tbl_companies(id) ON DELETE SET NULL;
