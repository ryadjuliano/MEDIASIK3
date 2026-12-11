import { useEffect, useState } from "react";
import PageBreadcrumb from "../../components/common/PageBreadCrumb";
import ComponentCard from "../../components/common/ComponentCard";
import PageMeta from "../../components/common/PageMeta";
import { Table, TableBody, TableCell, TableHeader, TableRow } from "../../components/ui/table";
import Badge from "../../components/ui/badge/Badge";
import Button from "../../components/ui/button/Button";
import { Modal } from "../../components/ui/modal";
import { useModal } from "../../hooks/useModal";
import Label from "../../components/form/Label";
import Input from "../../components/form/input/InputField";
import TextArea from "../../components/form/input/TextArea";
import { getBriefings, createBriefing, type Briefing, type BriefingLists } from "../../api/briefingApi";

const emptyLists: BriefingLists = { active: [], upcoming: [], history: [] };

export default function BriefingManagement() {
  const [lists, setLists] = useState<BriefingLists>(emptyLists);
  const [isLoading, setIsLoading] = useState(true);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [scheduledAt, setScheduledAt] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const { isOpen, openModal, closeModal } = useModal();

  const fetchBriefings = async () => {
    setIsLoading(true);
    try {
      setLists(await getBriefings());
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchBriefings();
  }, []);

  const handleCreate = async () => {
    if (!title || !scheduledAt) return;
    setIsSaving(true);
    try {
      await createBriefing({ title, content, scheduledAt: new Date(scheduledAt).toISOString() });
      setTitle("");
      setContent("");
      setScheduledAt("");
      closeModal();
      await fetchBriefings();
    } finally {
      setIsSaving(false);
    }
  };

  const renderTable = (items: Briefing[], emptyMessage: string) => (
    <div className="overflow-hidden rounded-xl border border-gray-200 dark:border-white/[0.05]">
      <div className="max-w-full overflow-x-auto">
        <Table>
          <TableHeader className="border-b border-gray-100 dark:border-white/[0.05]">
            <TableRow>
              <TableCell isHeader className="px-5 py-3 font-medium text-gray-500 text-start text-theme-xs dark:text-gray-400">
                Judul
              </TableCell>
              <TableCell isHeader className="px-5 py-3 font-medium text-gray-500 text-start text-theme-xs dark:text-gray-400">
                Terjadwal
              </TableCell>
              <TableCell isHeader className="px-5 py-3 font-medium text-gray-500 text-start text-theme-xs dark:text-gray-400">
                Audio
              </TableCell>
            </TableRow>
          </TableHeader>
          <TableBody className="divide-y divide-gray-100 dark:divide-white/[0.05]">
            {!isLoading && items.length === 0 && (
              <TableRow>
                <TableCell className="px-5 py-6 text-center text-sm text-gray-500 dark:text-gray-400">
                  {emptyMessage}
                </TableCell>
              </TableRow>
            )}
            {items.map((item) => (
              <TableRow key={item.id}>
                <TableCell className="px-5 py-4 text-start text-sm font-medium text-gray-800 dark:text-white/90">
                  {item.title}
                </TableCell>
                <TableCell className="px-5 py-4 text-start text-sm text-gray-500 dark:text-gray-400">
                  {new Date(item.scheduledAt).toLocaleString("id-ID")}
                </TableCell>
                <TableCell className="px-5 py-4 text-start">
                  <Badge size="sm" color={item.audioUrl ? "success" : "light"}>
                    {item.audioUrl ? "Tersedia" : "Teks saja"}
                  </Badge>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );

  return (
    <>
      <PageMeta title="Briefing K3 | MediasiK3 Admin" description="Kelola briefing keselamatan kerja" />
      <PageBreadcrumb pageTitle="Briefing K3" />

      <div className="space-y-6">
        <ComponentCard title="Briefing Aktif" desc="Sedang berjalan dan wajib diacknowledge pekerja">
          <Button size="sm" className="mb-4" onClick={openModal}>
            Buat Briefing Baru
          </Button>
          {renderTable(lists.active, "Tidak ada briefing aktif.")}
        </ComponentCard>

        <ComponentCard title="Briefing Mendatang" desc="Terjadwal untuk waktu berikutnya">
          {renderTable(lists.upcoming, "Tidak ada briefing terjadwal.")}
        </ComponentCard>

        <ComponentCard title="Riwayat Briefing" desc="Briefing yang telah berakhir">
          {renderTable(lists.history, "Belum ada riwayat briefing.")}
        </ComponentCard>
      </div>

      <Modal isOpen={isOpen} onClose={closeModal} className="max-w-[560px] m-4">
        <div className="relative w-full p-4 overflow-y-auto bg-white no-scrollbar rounded-3xl dark:bg-gray-900 lg:p-8">
          <h4 className="mb-6 text-xl font-semibold text-gray-800 dark:text-white/90">Buat Briefing Baru</h4>
          <div className="space-y-5">
            <div>
              <Label>Judul</Label>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Judul briefing" />
            </div>
            <div>
              <Label>Isi Briefing</Label>
              <TextArea value={content} onChange={(value) => setContent(value)} rows={4} placeholder="Konten briefing" />
            </div>
            <div>
              <Label>Waktu Mulai</Label>
              <Input
                type="datetime-local"
                value={scheduledAt}
                onChange={(e) => setScheduledAt(e.target.value)}
              />
            </div>
          </div>
          <div className="flex items-center gap-3 mt-6 justify-end">
            <Button size="sm" variant="outline" onClick={closeModal}>
              Batal
            </Button>
            <Button size="sm" onClick={handleCreate} disabled={isSaving}>
              {isSaving ? "Menyimpan..." : "Simpan"}
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
