import { useEffect, useState } from "react";
import PageBreadcrumb from "../../components/common/PageBreadCrumb";
import ComponentCard from "../../components/common/ComponentCard";
import PageMeta from "../../components/common/PageMeta";
import { Table, TableBody, TableCell, TableHeader, TableRow } from "../../components/ui/table";
import { Modal } from "../../components/ui/modal";
import { useModal } from "../../hooks/useModal";
import Button from "../../components/ui/button/Button";
import Input from "../../components/form/input/InputField";
import Label from "../../components/form/Label";
import Select from "../../components/form/Select";
import { getCompanies, createCompany, getUsers, type Company } from "../../api/adminApi";
import { useAuth } from "../../context/AuthContext";
import { ROLES } from "../../constants/roles";

export default function CompanyManagement() {
  const { role } = useAuth();
  const isSuperAdmin = role === ROLES.SUPER_ADMIN;

  const [companies, setCompanies] = useState<Company[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [hseOptions, setHseOptions] = useState<{ value: string; label: string }[]>([]);

  const [newName, setNewName] = useState("");
  const [newHseId, setNewHseId] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const { isOpen: isCreateOpen, openModal: openCreateModal, closeModal: closeCreateModal } = useModal();

  const fetchCompanies = async () => {
    setIsLoading(true);
    try {
      const items = await getCompanies();
      setCompanies(items);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchCompanies();
    // Only super_admin needs to pick which HSE a new company belongs to —
    // hse creating one is always scoped to itself server-side.
    if (isSuperAdmin) {
      getUsers().then((users) => {
        setHseOptions(
          users.filter((u) => u.role === ROLES.HSE).map((u) => ({ value: String(u.id), label: u.name })),
        );
      });
    }
  }, [isSuperAdmin]);

  const handleOpenCreate = () => {
    setNewName("");
    setNewHseId("");
    setCreateError(null);
    openCreateModal();
  };

  const handleCreate = async () => {
    if (!newName.trim()) {
      setCreateError("Nama perusahaan wajib diisi");
      return;
    }
    if (isSuperAdmin && !newHseId) {
      setCreateError("HSE pengelola wajib dipilih");
      return;
    }
    setIsCreating(true);
    setCreateError(null);
    try {
      await createCompany({ name: newName, hseId: isSuperAdmin ? Number(newHseId) : undefined });
      closeCreateModal();
      await fetchCompanies();
    } catch (err) {
      const message =
        typeof err === "object" && err !== null && "message" in err
          ? String((err as { message: unknown }).message)
          : "Gagal menambahkan perusahaan";
      setCreateError(message);
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <>
      <PageMeta title="Manajemen Perusahaan | MediasiK3 Admin" description="Kelola perusahaan welder" />
      <PageBreadcrumb pageTitle="Perusahaan" />

      <ComponentCard
        title="Daftar Perusahaan"
        desc={
          isSuperAdmin
            ? "Semua perusahaan yang terdaftar di seluruh HSE"
            : "Perusahaan yang Anda kelola — welder baru harus ditugaskan ke salah satu perusahaan ini"
        }
      >
        <Button size="sm" className="mb-4" onClick={handleOpenCreate}>
          Tambah Perusahaan
        </Button>

        <div className="overflow-hidden rounded-xl border border-gray-200 dark:border-white/[0.05]">
          <div className="max-w-full overflow-x-auto">
            <Table>
              <TableHeader className="border-b border-gray-100 dark:border-white/[0.05]">
                <TableRow>
                  <TableCell isHeader className="px-5 py-3 font-medium text-gray-500 text-start text-theme-xs dark:text-gray-400">
                    Nama Perusahaan
                  </TableCell>
                  {isSuperAdmin && (
                    <TableCell isHeader className="px-5 py-3 font-medium text-gray-500 text-start text-theme-xs dark:text-gray-400">
                      HSE Pengelola
                    </TableCell>
                  )}
                </TableRow>
              </TableHeader>
              <TableBody className="divide-y divide-gray-100 dark:divide-white/[0.05]">
                {!isLoading && companies.length === 0 && (
                  <TableRow>
                    <TableCell className="px-5 py-6 text-center text-sm text-gray-500 dark:text-gray-400">
                      Belum ada perusahaan.
                    </TableCell>
                  </TableRow>
                )}
                {companies.map((company) => (
                  <TableRow key={company.id}>
                    <TableCell className="px-5 py-4 text-start text-sm font-medium text-gray-800 dark:text-white/90">
                      {company.name}
                    </TableCell>
                    {isSuperAdmin && (
                      <TableCell className="px-5 py-4 text-start text-sm text-gray-500 dark:text-gray-400">
                        {company.hseName}
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      </ComponentCard>

      <Modal isOpen={isCreateOpen} onClose={closeCreateModal} className="max-w-[500px] m-4">
        <div className="relative w-full p-4 overflow-y-auto bg-white no-scrollbar rounded-3xl dark:bg-gray-900 lg:p-8">
          <h4 className="mb-6 text-xl font-semibold text-gray-800 dark:text-white/90">Tambah Perusahaan</h4>

          {createError && (
            <div className="mb-4 rounded-lg border border-error-200 bg-error-50 px-4 py-3 text-sm text-error-600 dark:border-error-500/30 dark:bg-error-500/10 dark:text-error-400">
              {createError}
            </div>
          )}

          <div className="space-y-5">
            <div>
              <Label>Nama Perusahaan</Label>
              <Input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Mis. PT A" />
            </div>
            {isSuperAdmin && (
              <div>
                <Label>HSE Pengelola</Label>
                <Select
                  options={hseOptions}
                  placeholder="Pilih HSE"
                  defaultValue={newHseId}
                  onChange={(value) => setNewHseId(value)}
                />
              </div>
            )}
          </div>

          <div className="flex items-center gap-3 mt-6 justify-end">
            <Button size="sm" variant="outline" onClick={closeCreateModal}>
              Batal
            </Button>
            <Button size="sm" onClick={handleCreate} disabled={isCreating}>
              {isCreating ? "Menyimpan..." : "Simpan"}
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
