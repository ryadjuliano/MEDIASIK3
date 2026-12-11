import { useEffect, useState } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableRow,
} from "../../ui/table";
import { getThreads, deleteThread } from "../../../api/Threats";
import { IMAGE_PATH } from "../../../config/config.js"; // 🔹 import base URL gambar

export default function TableInformasi({ refreshKey = 0, onEdit }) {
  const [threads, setThreads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  useEffect(() => {
    const fetchThreads = async () => {
      try {
        const data = await getThreads();
        setThreads(Array.isArray(data) ? data : data.data || []);
      } catch (err) {
        console.error("Gagal memuat data threats:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchThreads();
  }, [refreshKey]);

  const handleDelete = async (item) => {
    if (!window.confirm(`Hapus "${item.title}"?`)) return;
    try {
      await deleteThread(item.id);
      setThreads((prev) => prev.filter((t) => t.id !== item.id));
    } catch (err) {
      alert("Gagal menghapus: " + (err.response?.data?.message || err.message));
    }
  };

  if (loading) {
    return <p className="p-4 text-gray-500">Memuat data...</p>;
  }

  const totalPages = Math.ceil(threads.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const currentData = threads.slice(startIndex, startIndex + itemsPerPage);

  const handlePrev = () => setCurrentPage((p) => Math.max(p - 1, 1));
  const handleNext = () => setCurrentPage((p) => Math.min(p + 1, totalPages));

  return (
    <div className="overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-white/[0.05] dark:bg-white/[0.03]">
      <div className="max-w-full overflow-x-auto">
        <Table>
          {/* Header */}
          <TableHeader className="border-b border-gray-100 dark:border-white/[0.05]">
            <TableRow>
              <TableCell isHeader className="px-5 py-3 font-medium text-start text-gray-500">
                No
              </TableCell>
              <TableCell isHeader className="px-5 py-3 font-medium text-start text-gray-500">
                Gambar
              </TableCell>
              <TableCell isHeader className="px-5 py-3 font-medium text-start text-gray-500">
                Judul
              </TableCell>
              <TableCell isHeader className="px-5 py-3 font-medium text-start text-gray-500">
                Kategori
              </TableCell>
              <TableCell isHeader className="px-5 py-3 font-medium text-start text-gray-500">
                Deskripsi
              </TableCell>
              <TableCell isHeader className="px-5 py-3 font-medium text-start text-gray-500">
                Tanggal
              </TableCell>
              <TableCell isHeader className="px-5 py-3 font-medium text-start text-gray-500">
                Aksi
              </TableCell>
            </TableRow>
          </TableHeader>

          {/* Body */}
          <TableBody className="divide-y divide-gray-100 dark:divide-white/[0.05]">
            {currentData.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="p-4 text-center text-gray-500">
                  Tidak ada data
                </TableCell>
              </TableRow>
            ) : (
              currentData.map((item, idx) => {
                // `image` is now a full Supabase Storage URL (backend-api-k3
                // moved off local disk uploads) — only prepend IMAGE_PATH for
                // any pre-migration row that still holds a bare filename.
                const imageSrc = item.image
                  ? /^https?:\/\//.test(item.image)
                    ? item.image
                    : `${IMAGE_PATH}${item.image}`
                  : null;

                return (
                  <TableRow key={item.id || idx}>
                    <TableCell className="px-5 py-4 text-start text-gray-800 dark:text-white/90">
                      {startIndex + idx + 1}
                    </TableCell>

                    {/* Gambar */}
                    <TableCell className="px-5 py-4 text-start">
                      {imageSrc ? (
                        <img
                          src={imageSrc}
                          alt={item.title || "Gambar"}
                          className="w-12 h-12 rounded-full object-cover border border-gray-200 shadow-sm"
                          loading="lazy"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center text-gray-400 text-sm">
                          -
                        </div>
                      )}
                    </TableCell>

                    {/* Data lainnya */}
                    <TableCell className="px-5 py-4 text-start text-gray-800 dark:text-white/90">
                      {item.title || "-"}
                    </TableCell>
                    <TableCell className="px-5 py-4 text-start text-gray-500 dark:text-gray-400">
                      {item.category_name || "-"}
                    </TableCell>
                    <TableCell className="px-5 py-4 text-start text-gray-500 dark:text-gray-400">
                      {item.description || "-"}
                    </TableCell>
                    <TableCell className="px-5 py-4 text-start text-gray-500 dark:text-gray-400">
                      {item.created_at
                        ? new Date(item.created_at).toLocaleDateString("id-ID")
                        : "-"}
                    </TableCell>
                    <TableCell className="px-5 py-4 text-start">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => onEdit && onEdit(item)}
                          className="px-3 py-1 text-xs font-medium text-blue-600 border border-blue-200 rounded-md hover:bg-blue-50"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => handleDelete(item)}
                          className="px-3 py-1 text-xs font-medium text-red-600 border border-red-200 rounded-md hover:bg-red-50"
                        >
                          Hapus
                        </button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      {/* Pagination */}
      {threads.length > itemsPerPage && (
        <div className="flex items-center justify-between px-5 py-3 border-t border-gray-100 dark:border-white/[0.05]">
          <button
            onClick={handlePrev}
            disabled={currentPage === 1}
            className={`px-3 py-1 text-sm rounded-md ${
              currentPage === 1
                ? "text-gray-400 cursor-not-allowed"
                : "text-blue-600 hover:underline"
            }`}
          >
            Sebelumnya
          </button>

          <span className="text-sm text-gray-600 dark:text-gray-300">
            Halaman {currentPage} dari {totalPages}
          </span>

          <button
            onClick={handleNext}
            disabled={currentPage === totalPages}
            className={`px-3 py-1 text-sm rounded-md ${
              currentPage === totalPages
                ? "text-gray-400 cursor-not-allowed"
                : "text-blue-600 hover:underline"
            }`}
          >
            Berikutnya
          </button>
        </div>
      )}
    </div>
  );
}
