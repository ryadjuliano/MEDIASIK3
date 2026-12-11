const supabase = require('../config/supabase');

// Uploads a multer memoryStorage file (has .buffer, .mimetype, .originalname)
// to a public Supabase Storage bucket and returns its public URL — the
// direct replacement for multer.diskStorage's local "uploads/<bucket>/" path.
async function uploadToSupabase(bucket, file) {
  const ext = file.originalname.includes('.') ? file.originalname.split('.').pop() : '';
  const path = `${file.fieldname}-${Date.now()}${ext ? `.${ext}` : ''}`;

  const { error } = await supabase.storage.from(bucket).upload(path, file.buffer, {
    contentType: file.mimetype,
    upsert: false,
  });
  if (error) throw new Error(`Supabase Storage upload failed: ${error.message}`);

  const { data } = supabase.storage.from(bucket).getPublicUrl(path);
  return data.publicUrl;
}

module.exports = { uploadToSupabase };
