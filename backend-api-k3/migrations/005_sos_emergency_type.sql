-- Fixed emergency-type taxonomy for the SOS button's "Jenis Darurat" selector.
ALTER TABLE tbl_sos ADD COLUMN emergency_type VARCHAR(30) NULL AFTER note;
