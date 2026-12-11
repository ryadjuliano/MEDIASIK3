import { useEffect, useState } from "react";
import PageBreadcrumb from "../../components/common/PageBreadCrumb";
import ComponentCard from "../../components/common/ComponentCard";
import PageMeta from "../../components/common/PageMeta";
import { Table, TableBody, TableCell, TableHeader, TableRow } from "../../components/ui/table";
import Badge from "../../components/ui/badge/Badge";
import { Modal } from "../../components/ui/modal";
import { useModal } from "../../hooks/useModal";
import Button from "../../components/ui/button/Button";
import Input from "../../components/form/input/InputField";
import Label from "../../components/form/Label";
import Select from "../../components/form/Select";
import { getUsers, createUser, updateUser, getCompanies, type AdminUser, type Company } from "../../api/adminApi";
import { useAuth } from "../../context/AuthContext";
import { ROLES, ROLE_LABELS } from "../../constants/roles";

const ROLE_OPTIONS = Object.entries(ROLE_LABELS).map(([value, label]) => ({ value, label }));
const STATUS_OPTIONS = [
  { value: "active", label: "Aktif" },
  { value: "pending", label: "Menunggu" },
  { value: "suspended", label: "Ditangguhkan" },
];

const statusColor: Record<string, "success" | "warning" | "error"> = {
  active: "success",
  pending: "warning",
  suspended: "error",
};

export default function UserManagement() {
  const { role: sessionRole } = useAuth();
  const isHse = sessionRole === ROLES.HSE;

  const [users, setUsers] = useState<AdminUser[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedUser, setSelectedUser] = useState<AdminUser | null>(null);
  const [role, setRole] = useState("");
  const [status, setStatus] = useState("");
  const [companyId, setCompanyId] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const { isOpen, openModal, closeModal } = useModal();

  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRole, setNewRole] = useState("welder");
  const [newStatus, setNewStatus] = useState("active");
  const [newCompanyId, setNewCompanyId] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const { isOpen: isCreateOpen, openModal: openCreateModal, closeModal: closeCreateModal } = useModal();

  const fetchUsers = async () => {
    setIsLoading(true);
    try {
      const items = await getUsers();
      setUsers(items);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
    // hse's getCompanies() already returns only companies it owns —
    // super_admin's returns every company, labeled with its owning HSE below.
    getCompanies().then(setCompanies);
  }, []);

  const companyOptions = companies.map((c) => ({
    value: String(c.id),
    label: isHse ? c.name : `${c.name} (HSE: ${c.hseName})`,
  }));

  const handleEdit = (user: AdminUser) => {
    setSelectedUser(user);
    setRole(user.role);
    setStatus(user.status);
    setCompanyId(user.companyId ? String(user.companyId) : "");
    openModal();
  };

  const handleSave = async () => {
    if (!selectedUser) return;
    setIsSaving(true);
    try {
      await updateUser(selectedUser.id, {
        role: isHse ? undefined : role,
        status,
        companyId: companyId ? Number(companyId) : undefined,
      });
      closeModal();
      await fetchUsers();
    } finally {
      setIsSaving(false);
    }
  };

  const handleOpenCreate = () => {
    setNewName("");
    setNewEmail("");
    setNewPhone("");
    setNewPassword("");
    setNewRole("welder");
    setNewStatus("active");
    setNewCompanyId("");
    setCreateError(null);
    openCreateModal();
  };

  const handleCreate = async () => {
    if (!newName.trim()) {
      setCreateError("Nama wajib diisi");
      return;
    }
    if (!newPhone.trim()) {
      setCreateError("No. HP wajib diisi");
      return;
    }
    if (isHse && !newCompanyId) {
      setCreateError(
        companies.length === 0
          ? "Anda belum memiliki perusahaan terdaftar. Tambahkan perusahaan terlebih dahulu di menu Perusahaan."
          : "Perusahaan wajib dipilih",
      );
      return;
    }
    setIsCreating(true);
    setCreateError(null);
    try {
      await createUser({
        name: newName,
        email: newEmail || undefined,
        phone: newPhone,
        password: newPassword || undefined,
        role: isHse ? "welder" : newRole,
        status: newStatus,
        companyId: newCompanyId ? Number(newCompanyId) : undefined,
      });
      closeCreateModal();
      await fetchUsers();
    } catch (err) {
      const message =
        typeof err === "object" && err !== null && "message" in err
          ? String((err as { message: unknown }).message)
          : "Gagal menambahkan pengguna";
      setCreateError(message);
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <>
      <PageMeta title="Manajemen Pengguna | MediasiK3 Admin" description="Kelola akun dan peran pengguna" />
      <PageBreadcrumb pageTitle="Manajemen Pengguna" />

      <ComponentCard title="Daftar Pengguna" desc="Kelola peran dan status akun seluruh pengguna sistem">
        <Button size="sm" className="mb-4" onClick={handleOpenCreate}>
          Tambah Pengguna
        </Button>

        <div className="overflow-hidden rounded-xl border border-gray-200 dark:border-white/[0.05]">
          <div className="max-w-full overflow-x-auto">
            <Table>
              <TableHeader className="border-b border-gray-100 dark:border-white/[0.05]">
                <TableRow>
                  <TableCell isHeader className="px-5 py-3 font-medium text-gray-500 text-start text-theme-xs dark:text-gray-400">
                    Nama
                  </TableCell>
                  <TableCell isHeader className="px-5 py-3 font-medium text-gray-500 text-start text-theme-xs dark:text-gray-400">
                    Kontak
                  </TableCell>
                  <TableCell isHeader className="px-5 py-3 font-medium text-gray-500 text-start text-theme-xs dark:text-gray-400">
                    Peran
                  </TableCell>
                  <TableCell isHeader className="px-5 py-3 font-medium text-gray-500 text-start text-theme-xs dark:text-gray-400">
                    Perusahaan
                  </TableCell>
                  <TableCell isHeader className="px-5 py-3 font-medium text-gray-500 text-start text-theme-xs dark:text-gray-400">
                    Status
                  </TableCell>
                  <TableCell isHeader className="px-5 py-3 font-medium text-gray-500 text-start text-theme-xs dark:text-gray-400">
                    Aksi
                  </TableCell>
                </TableRow>
              </TableHeader>
              <TableBody className="divide-y divide-gray-100 dark:divide-white/[0.05]">
                {!isLoading && users.length === 0 && (
                  <TableRow>
                    <TableCell className="px-5 py-6 text-center text-sm text-gray-500 dark:text-gray-400">
                      Belum ada pengguna.
                    </TableCell>
                  </TableRow>
                )}
                {users.map((user) => (
                  <TableRow key={user.id}>
                    <TableCell className="px-5 py-4 text-start text-sm font-medium text-gray-800 dark:text-white/90">
                      {user.name}
                    </TableCell>
                    <TableCell className="px-5 py-4 text-start text-sm text-gray-500 dark:text-gray-400">
                      <div>{user.email}</div>
                      {user.phone && <div className="text-theme-xs text-gray-400">{user.phone}</div>}
                    </TableCell>
                    <TableCell className="px-5 py-4 text-start text-sm text-gray-500 dark:text-gray-400">
                      {ROLE_LABELS[user.role] ?? user.role}
                    </TableCell>
                    <TableCell className="px-5 py-4 text-start text-sm text-gray-500 dark:text-gray-400">
                      {user.companyName ?? "—"}
                    </TableCell>
                    <TableCell className="px-5 py-4 text-start">
                      <Badge size="sm" color={statusColor[user.status] ?? "warning"}>
                        {user.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="px-5 py-4 text-start">
                      <Button size="sm" variant="outline" onClick={() => handleEdit(user)}>
                        Kelola
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      </ComponentCard>

      <Modal isOpen={isOpen} onClose={closeModal} className="max-w-[500px] m-4">
        <div className="relative w-full p-4 overflow-y-auto bg-white no-scrollbar rounded-3xl dark:bg-gray-900 lg:p-8">
          <h4 className="mb-2 text-xl font-semibold text-gray-800 dark:text-white/90">Kelola Pengguna</h4>
          <p className="mb-6 text-sm text-gray-500 dark:text-gray-400">{selectedUser?.name}</p>
          <div className="space-y-5">
            {!isHse && (
              <div>
                <Label>Peran</Label>
                <Select
                  key={`role-${selectedUser?.id}`}
                  options={ROLE_OPTIONS}
                  defaultValue={role}
                  onChange={(value) => setRole(value)}
                />
              </div>
            )}
            <div>
              <Label>Status Akun</Label>
              <Select
                key={`status-${selectedUser?.id}`}
                options={STATUS_OPTIONS}
                defaultValue={status}
                onChange={(value) => setStatus(value)}
              />
            </div>
            {selectedUser?.role === "welder" && (
              <div>
                <Label>Perusahaan</Label>
                <Select
                  key={`company-${selectedUser?.id}`}
                  options={companyOptions}
                  placeholder="Pilih perusahaan"
                  defaultValue={companyId}
                  onChange={(value) => setCompanyId(value)}
                />
              </div>
            )}
          </div>
          <div className="flex items-center gap-3 mt-6 justify-end">
            <Button size="sm" variant="outline" onClick={closeModal}>
              Batal
            </Button>
            <Button size="sm" onClick={handleSave} disabled={isSaving}>
              {isSaving ? "Menyimpan..." : "Simpan"}
            </Button>
          </div>
        </div>
      </Modal>

      <Modal isOpen={isCreateOpen} onClose={closeCreateModal} className="max-w-[500px] m-4">
        <div className="relative w-full p-4 overflow-y-auto bg-white no-scrollbar rounded-3xl dark:bg-gray-900 lg:p-8">
          <h4 className="mb-6 text-xl font-semibold text-gray-800 dark:text-white/90">Tambah Pengguna</h4>

          {createError && (
            <div className="mb-4 rounded-lg border border-error-200 bg-error-50 px-4 py-3 text-sm text-error-600 dark:border-error-500/30 dark:bg-error-500/10 dark:text-error-400">
              {createError}
            </div>
          )}

          <div className="space-y-5">
            <div>
              <Label>Nama</Label>
              <Input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Nama lengkap" />
            </div>
            <div>
              <Label>No. HP</Label>
              <Input
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                placeholder="08123456789 (dipakai untuk login di Android)"
              />
            </div>
            <div>
              <Label>Email (opsional, untuk login Super Admin/HSE/Disnaker)</Label>
              <Input type="email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} placeholder="nama@email.com" />
            </div>
            <div>
              <Label>Password (opsional — default 123456 jika dikosongkan)</Label>
              <Input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Password"
              />
            </div>
            {isHse ? (
              <div>
                <Label>Peran</Label>
                <Input value={ROLE_LABELS.welder} disabled />
              </div>
            ) : (
              <div>
                <Label>Peran</Label>
                <Select options={ROLE_OPTIONS} defaultValue={newRole} onChange={(value) => setNewRole(value)} />
              </div>
            )}
            <div>
              <Label>Status Akun</Label>
              <Select options={STATUS_OPTIONS} defaultValue={newStatus} onChange={(value) => setNewStatus(value)} />
            </div>
            {(isHse || newRole === "welder") && (
              <div>
                <Label>Perusahaan{isHse ? "" : " (opsional)"}</Label>
                <Select
                  options={companyOptions}
                  placeholder="Pilih perusahaan"
                  defaultValue={newCompanyId}
                  onChange={(value) => setNewCompanyId(value)}
                />
                {isHse && companies.length === 0 && (
                  <p className="mt-1.5 text-xs text-error-500">
                    Anda belum memiliki perusahaan terdaftar — buka menu Perusahaan untuk menambahkannya dulu.
                  </p>
                )}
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
