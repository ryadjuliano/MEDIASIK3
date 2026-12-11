-- Extra fields for the redesigned incident report form: exact location
-- description, affected body part, and first-aid action taken — all
-- free-text detail welders provide alongside the fixed type/severity/description.
ALTER TABLE tbl_report
  ADD COLUMN location_detail VARCHAR(255) NULL AFTER type_incident,
  ADD COLUMN body_part_affected VARCHAR(100) NULL AFTER location_detail,
  ADD COLUMN first_aid_action TEXT NULL AFTER description;
