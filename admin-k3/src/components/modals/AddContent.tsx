import { useState, useEffect } from "react";
import { Modal } from "../ui/modal";
import Button from "../ui/button/Button";
import Input from "../form/input/InputField";
import Label from "../form/Label";
import { createThread, updateThread, getCategories } from "../../api/Threats";
import { X } from "lucide-react"; // ✅ ikon close (pakai lucide-react)

export default function AddContent({ isOpen, onClose, onSave, editData = null as any }) {
  const isEdit = !!editData;
  const [formData, setFormData] = useState({
    title: "",
    category_id: "",
    description: "",
    image: null,
    video: null,
    pdf: null,
  });

  const [categories, setCategories] = useState([]);
  const [loadingCategories, setLoadingCategories] = useState(false);
  const [previewImage, setPreviewImage] = useState(null);
  const [previewVideo, setPreviewVideo] = useState(null);

  useEffect(() => {
    if (isOpen) {
      fetchCategories();
      setFormData({
        title: editData?.title || "",
        category_id: editData?.category_id ? String(editData.category_id) : "",
        description: editData?.description || "",
        image: null,
        video: null,
        pdf: null,
      });
      setPreviewImage(editData?.image || null);
      setPreviewVideo(null);
    }
  }, [isOpen, editData]);

  const fetchCategories = async () => {
    setLoadingCategories(true);
    try {
      const res = await getCategories();
      setCategories(res || []);
    } catch (err) {
      console.error("Gagal mengambil kategori:", err);
      alert("Gagal memuat kategori");
    } finally {
      setLoadingCategories(false);
    }
  };

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleFileChange = (e) => {
    const { name, files } = e.target;
    const file = files[0];
    setFormData((prev) => ({
      ...prev,
      [name]: file,
    }));

    if (!file) return;
    if (name === "image") {
      setPreviewImage(URL.createObjectURL(file));
    }
    if (name === "video") {
      setPreviewVideo(URL.createObjectURL(file));
    }
  };

  // 🔹 hapus preview dan file
  const handleRemoveFile = (type) => {
    if (type === "image") {
      setPreviewImage(null);
      setFormData((prev) => ({ ...prev, image: null }));
    } else if (type === "video") {
      setPreviewVideo(null);
      setFormData((prev) => ({ ...prev, video: null }));
    } else if (type === "pdf") {
      setFormData((prev) => ({ ...prev, pdf: null }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const form = new FormData();
      form.append("title", formData.title);
      form.append("category_id", formData.category_id);
      form.append("description", formData.description);
      if (formData.image) form.append("image", formData.image);
      if (formData.video) form.append("video", formData.video);
      if (formData.pdf) form.append("pdf", formData.pdf);

      const res = isEdit ? await updateThread(editData.id, form) : await createThread(form);
      alert(isEdit ? "Data berhasil diperbarui!" : "Data berhasil disimpan!");
      if (onSave) onSave(res);
      onClose();
    } catch (err) {
      console.error("Gagal menyimpan data:", err);
      alert("Gagal menyimpan data: " + (err.response?.data?.message || err.message));
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} className="max-w-[700px] m-4">
      <div className="relative w-full p-4 overflow-y-auto bg-white no-scrollbar rounded-3xl dark:bg-gray-900 lg:p-11">
        <div className="px-2 pr-14">
          <h4 className="mb-2 text-2xl font-semibold text-gray-800 dark:text-white/90">
            {isEdit ? "Edit Informasi" : "Tambah Informasi"}
          </h4>
          <p className="mb-6 text-sm text-gray-500 dark:text-gray-400 lg:mb-7">
            {isEdit ? "Ubah informasi lalu simpan." : "Lengkapi informasi untuk menambah data baru."}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col">
          <div className="px-2 overflow-y-auto custom-scrollbar">
            <div className="grid grid-cols-1 gap-x-6 gap-y-5 lg:grid-cols-2">
              {/* Judul */}
              <div>
                <Label>Judul</Label>
                <Input
                  name="title"
                  type="text"
                  placeholder="Masukkan judul"
                  value={formData.title}
                  onChange={handleChange}
                />
              </div>

              {/* Kategori */}
              <div>
                <Label>Kategori</Label>
                <select
                  name="category_id"
                  value={formData.category_id}
                  onChange={handleChange}
                  className="w-full px-3 py-2 border rounded-lg dark:bg-gray-800 dark:text-white border-gray-300 dark:border-gray-700"
                  disabled={loadingCategories}
                >
                  <option value="">-- Pilih Kategori --</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Deskripsi */}
              <div className="lg:col-span-2">
                <Label>Deskripsi</Label>
                <textarea
                  name="description"
                  placeholder="Tuliskan deskripsi lengkap..."
                  value={formData.description}
                  onChange={handleChange}
                  rows={5}
                  className="w-full px-3 py-2 border rounded-lg resize-y dark:bg-gray-800 dark:text-white border-gray-300 dark:border-gray-700"
                />
              </div>

              {/* Upload Gambar */}
              <div className="relative">
                <Label>Upload Gambar</Label>
                <input
                  type="file"
                  name="image"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 
                             file:rounded-lg file:border-0 file:text-sm file:font-semibold
                             file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                />
                {previewImage && (
                  <div className="relative mt-2">
                    <img
                      src={previewImage}
                      alt="Preview"
                      className="rounded-lg w-full max-h-48 object-cover border"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemoveFile("image")}
                      className="absolute top-2 right-2 bg-black/50 text-white rounded-full p-1 hover:bg-black"
                    >
                      <X size={16} />
                    </button>
                  </div>
                )}
              </div>

              {/* Upload Video */}
              <div className="relative">
                <Label>Upload Video</Label>
                <input
                  type="file"
                  name="video"
                  accept="video/*"
                  onChange={handleFileChange}
                  className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 
                             file:rounded-lg file:border-0 file:text-sm file:font-semibold
                             file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                />
                {previewVideo && (
                  <div className="relative mt-2">
                    <video
                      src={previewVideo}
                      controls
                      className="rounded-lg w-full max-h-48 border"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemoveFile("video")}
                      className="absolute top-2 right-2 bg-black/50 text-white rounded-full p-1 hover:bg-black"
                    >
                      <X size={16} />
                    </button>
                  </div>
                )}
              </div>

              {/* Upload PDF */}
              <div className="relative">
                <Label>Upload PDF</Label>
                <input
                  key={formData.pdf ? "pdf-set" : "pdf-empty"}
                  type="file"
                  name="pdf"
                  accept="application/pdf"
                  onChange={handleFileChange}
                  className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 
                             file:rounded-lg file:border-0 file:text-sm file:font-semibold
                             file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                />
                {formData.pdf && (
                  <div className="flex items-center justify-between mt-2 text-sm text-gray-600 border rounded-lg px-3 py-2">
                    <span className="truncate">{(formData.pdf as File).name}</span>
                    <button type="button" onClick={() => handleRemoveFile("pdf")}>
                      <X size={16} />
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Tombol */}
          <div className="flex items-center gap-3 px-2 mt-6 lg:justify-end">
            <Button size="sm" variant="outline" type="button" onClick={onClose}>
              Tutup
            </Button>
            <Button size="sm" type="submit">
              Simpan
            </Button>
          </div>
        </form>
      </div>
    </Modal>
  );
}
