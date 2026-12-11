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
import Select from "../../components/form/Select";
import {
  getRegulations,
  getCategories,
  createRegulation,
  type Regulation,
  type Category,
} from "../../api/regulationApi";

export default function RegulationManagement() {
  const [regulations, setRegulations] = useState<Regulation[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const { isOpen, openModal, closeModal } = useModal();

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const [regulationItems, categoryItems] = await Promise.all([getRegulations(), getCategories()]);
      setRegulations(regulationItems);
      setCategories(categoryItems);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleCreate = async () => {
    if (!title || !categoryId) return;
    setIsSaving(true);
    try {
      await createRegulation({ title, categoryId: Number(categoryId), content });
      setTitle("");
      setContent("");
      setCategoryId("");
      closeModal();
      await fetchData();
    } finally {
      setIsSaving(false);
    }
  };

  const categoryOptions = categories.map((c) => ({ value: String(c.id), label: c.name }));

  return (
    <>
      <PageMeta title="Regulasi & SOP | MediasiK3 Admin" description="Kelola dokumen regulasi dan SOP K3" />
      <PageBreadcrumb pageTitle="Regulasi & SOP" />

      <ComponentCard title="Daftar Regulasi" desc="Dokumen regulasi dan SOP yang dapat diakses seluruh pengguna">
        <Button size="sm" className="mb-4" onClick={openModal}>
          Tambah Regulasi
        </Button>
        <div className="overflow-hidden rounded-xl border border-gray-200 dark:border-white/[0.05]">
          <div className="max-w-full overflow-x-auto">
            <Table>
              <TableHeader className="border-b border-gray-100 dark:border-white/[0.05]">
                <TableRow>
                  <TableCell isHeader className="px-5 py-3 font-medium text-gray-500 text-start text-theme-xs dark:text-gray-400">
                    Judul
                  </TableCell>
                  <TableCell isHeader className="px-5 py-3 font-medium text-gray-500 text-start text-theme-xs dark:text-gray-400">
                    Kategori
                  </TableCell>
                </TableRow>
              </TableHeader>
              <TableBody className="divide-y divide-gray-100 dark:divide-white/[0.05]">
                {!isLoading && regulations.length === 0 && (
                  <TableRow>
                    <TableCell className="px-5 py-6 text-center text-sm text-gray-500 dark:text-gray-400">
                      Belum ada regulasi.
                    </TableCell>
                  </TableRow>
                )}
                {regulations.map((regulation) => (
                  <TableRow key={regulation.id}>
                    <TableCell className="px-5 py-4 text-start text-sm font-medium text-gray-800 dark:text-white/90">
                      {regulation.title}
                    </TableCell>
                    <TableCell className="px-5 py-4 text-start">
                      <Badge size="sm" color="primary">
                        {regulation.category ?? "-"}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      </ComponentCard>

      <Modal isOpen={isOpen} onClose={closeModal} className="max-w-[560px] m-4">
        <div className="relative w-full p-4 overflow-y-auto bg-white no-scrollbar rounded-3xl dark:bg-gray-900 lg:p-8">
          <h4 className="mb-6 text-xl font-semibold text-gray-800 dark:text-white/90">Tambah Regulasi</h4>
          <div className="space-y-5">
            <div>
              <Label>Judul</Label>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Judul regulasi/SOP" />
            </div>
            <div>
              <Label>Kategori</Label>
              <Select options={categoryOptions} defaultValue={categoryId} onChange={(value) => setCategoryId(value)} />
            </div>
            <div>
              <Label>Isi</Label>
              <TextArea value={content} onChange={(value) => setContent(value)} rows={5} placeholder="Isi regulasi" />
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
