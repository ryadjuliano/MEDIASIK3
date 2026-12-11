const multer = require("multer");

// Memory storage (not diskStorage) — files land in Supabase Storage now, so
// there's nothing to write to a local "uploads/" folder. See
// src/utils/storageUpload.js for the actual upload-to-Supabase step.
const storage = multer.memoryStorage();

const fileFilter = (req, file, cb) => {
  const allowedImageTypes = ["image/jpeg", "image/png", "image/jpg"];
  const allowedVideoTypes = ["video/mp4", "video/mpeg", "video/quicktime"];

  const allowedDocTypes = ["application/pdf"];

  if (
    allowedImageTypes.includes(file.mimetype) ||
    allowedVideoTypes.includes(file.mimetype) ||
    allowedDocTypes.includes(file.mimetype)
  ) {
    cb(null, true);
  } else {
    cb(new Error("Invalid file type. Only images, videos and PDFs are allowed!"), false);
  }
};

const upload = multer({ storage, fileFilter });

module.exports = upload;
