import { useEffect, useState } from "react";
import PageBreadcrumb from "../../components/common/PageBreadCrumb";
import ComponentCard from "../../components/common/ComponentCard";
import PageMeta from "../../components/common/PageMeta";
import { Table, TableBody, TableCell, TableHeader, TableRow } from "../../components/ui/table";
import Badge from "../../components/ui/badge/Badge";
import Select from "../../components/form/Select";
import Button from "../../components/ui/button/Button";
import { getAllOrders, updateOrderStatus, type AdminOrder } from "../../api/marketplaceApi";

const formatRupiah = (value: number) => `Rp ${value.toLocaleString("id-ID")}`;

const STATUS_OPTIONS = [
  { value: "pending_payment", label: "Menunggu Pembayaran" },
  { value: "paid", label: "Sudah Dibayar" },
  { value: "processing", label: "Diproses" },
  { value: "shipped", label: "Dikirim" },
  { value: "completed", label: "Selesai" },
  { value: "cancelled", label: "Dibatalkan" },
];

const statusColor: Record<string, "success" | "warning" | "error" | "info"> = {
  pending_payment: "warning",
  paid: "info",
  processing: "info",
  shipped: "info",
  completed: "success",
  cancelled: "error",
};

export default function TransactionManagement() {
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [pendingStatus, setPendingStatus] = useState<Record<number, string>>({});
  const [savingId, setSavingId] = useState<number | null>(null);

  const fetchOrders = async () => {
    setIsLoading(true);
    try {
      setOrders(await getAllOrders());
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, []);

  const handleUpdateStatus = async (id: number) => {
    const status = pendingStatus[id];
    if (!status) return;
    setSavingId(id);
    try {
      await updateOrderStatus(id, status);
      await fetchOrders();
    } finally {
      setSavingId(null);
    }
  };

  const pendingCount = orders.filter((o) => o.status === "pending_payment").length;

  return (
    <>
      <PageMeta title="Transaksi | MEDIASIK3 Admin" description="Pantau dan kelola transaksi marketplace" />
      <PageBreadcrumb pageTitle="Transaksi" />

      <ComponentCard title="Daftar Transaksi" desc={`${pendingCount} transaksi menunggu pembayaran`}>
        <div className="overflow-hidden rounded-xl border border-gray-200 dark:border-white/[0.05]">
          <div className="max-w-full overflow-x-auto">
            <Table>
              <TableHeader className="border-b border-gray-100 dark:border-white/[0.05]">
                <TableRow>
                  <TableCell isHeader className="px-5 py-3 font-medium text-gray-500 text-start text-theme-xs dark:text-gray-400">
                    Pembeli
                  </TableCell>
                  <TableCell isHeader className="px-5 py-3 font-medium text-gray-500 text-start text-theme-xs dark:text-gray-400">
                    Total
                  </TableCell>
                  <TableCell isHeader className="px-5 py-3 font-medium text-gray-500 text-start text-theme-xs dark:text-gray-400">
                    Tanggal
                  </TableCell>
                  <TableCell isHeader className="px-5 py-3 font-medium text-gray-500 text-start text-theme-xs dark:text-gray-400">
                    Status
                  </TableCell>
                  <TableCell isHeader className="px-5 py-3 font-medium text-gray-500 text-start text-theme-xs dark:text-gray-400">
                    Ubah Status
                  </TableCell>
                </TableRow>
              </TableHeader>
              <TableBody className="divide-y divide-gray-100 dark:divide-white/[0.05]">
                {!isLoading && orders.length === 0 && (
                  <TableRow>
                    <TableCell className="px-5 py-6 text-center text-sm text-gray-500 dark:text-gray-400">
                      Belum ada transaksi.
                    </TableCell>
                  </TableRow>
                )}
                {orders.map((order) => (
                  <TableRow key={order.id}>
                    <TableCell className="px-5 py-4 text-start text-sm font-medium text-gray-800 dark:text-white/90">
                      {order.userName}
                    </TableCell>
                    <TableCell className="px-5 py-4 text-start text-sm text-gray-700 dark:text-gray-300">
                      {formatRupiah(order.total)}
                    </TableCell>
                    <TableCell className="px-5 py-4 text-start text-sm text-gray-500 dark:text-gray-400">
                      {new Date(order.createdAt).toLocaleString("id-ID")}
                    </TableCell>
                    <TableCell className="px-5 py-4 text-start">
                      <Badge size="sm" color={statusColor[order.status] ?? "warning"}>
                        {STATUS_OPTIONS.find((s) => s.value === order.status)?.label ?? order.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="px-5 py-4 text-start">
                      <div className="flex items-center gap-2">
                        <div className="w-44">
                          <Select
                            options={STATUS_OPTIONS}
                            defaultValue={order.status}
                            onChange={(value) => setPendingStatus((prev) => ({ ...prev, [order.id]: value }))}
                          />
                        </div>
                        <Button
                          size="sm"
                          onClick={() => handleUpdateStatus(order.id)}
                          disabled={savingId === order.id || !pendingStatus[order.id]}
                        >
                          {savingId === order.id ? "..." : "Simpan"}
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      </ComponentCard>
    </>
  );
}
