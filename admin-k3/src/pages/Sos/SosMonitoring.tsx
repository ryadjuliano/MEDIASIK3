import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import PageBreadcrumb from "../../components/common/PageBreadCrumb";
import ComponentCard from "../../components/common/ComponentCard";
import PageMeta from "../../components/common/PageMeta";
import { Table, TableBody, TableCell, TableHeader, TableRow } from "../../components/ui/table";
import Badge from "../../components/ui/badge/Badge";
import Button from "../../components/ui/button/Button";
import { getAllSos, resolveSos, type AdminSos } from "../../api/adminApi";

const statusColor: Record<string, "success" | "warning" | "error"> = {
  active: "error",
  resolved: "success",
};

const emergencyTypeLabel: Record<string, string> = {
  fire: "Kebakaran",
  explosion: "Ledakan",
  fall_from_height: "Terjatuh dari Ketinggian",
  struck_by_steel_plate: "Tertimpa Plat Baja",
};

export default function SosMonitoring() {
  const [items, setItems] = useState<AdminSos[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [resolvingId, setResolvingId] = useState<number | null>(null);
  const [searchParams] = useSearchParams();
  const highlightId = searchParams.get("highlight") ? Number(searchParams.get("highlight")) : null;

  const fetchSos = async () => {
    setIsLoading(true);
    try {
      setItems(await getAllSos());
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchSos();
  }, []);

  // Coming from a notification click — scroll straight to that SOS case.
  useEffect(() => {
    if (!highlightId || items.length === 0) return;
    document.getElementById(`sos-row-${highlightId}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [highlightId, items]);

  const handleResolve = async (id: number) => {
    setResolvingId(id);
    try {
      await resolveSos(id);
      await fetchSos();
    } finally {
      setResolvingId(null);
    }
  };

  const activeCount = items.filter((i) => i.status === "active").length;

  return (
    <>
      <PageMeta title="SOS Monitoring | MediasiK3 Admin" description="Pantau dan tanggapi laporan SOS darurat" />
      <PageBreadcrumb pageTitle="SOS Monitoring" />

      <ComponentCard
        title="Laporan SOS"
        desc={`${activeCount} kasus aktif membutuhkan penanganan`}
      >
        <div className="overflow-hidden rounded-xl border border-gray-200 dark:border-white/[0.05]">
          <div className="max-w-full overflow-x-auto">
            <Table>
              <TableHeader className="border-b border-gray-100 dark:border-white/[0.05]">
                <TableRow>
                  <TableCell isHeader className="px-5 py-3 font-medium text-gray-500 text-start text-theme-xs dark:text-gray-400">
                    Pelapor
                  </TableCell>
                  <TableCell isHeader className="px-5 py-3 font-medium text-gray-500 text-start text-theme-xs dark:text-gray-400">
                    Jenis Darurat
                  </TableCell>
                  <TableCell isHeader className="px-5 py-3 font-medium text-gray-500 text-start text-theme-xs dark:text-gray-400">
                    Catatan
                  </TableCell>
                  <TableCell isHeader className="px-5 py-3 font-medium text-gray-500 text-start text-theme-xs dark:text-gray-400">
                    Lokasi
                  </TableCell>
                  <TableCell isHeader className="px-5 py-3 font-medium text-gray-500 text-start text-theme-xs dark:text-gray-400">
                    Waktu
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
                {!isLoading && items.length === 0 && (
                  <TableRow>
                    <TableCell className="px-5 py-6 text-center text-sm text-gray-500 dark:text-gray-400">
                      Tidak ada laporan SOS.
                    </TableCell>
                  </TableRow>
                )}
                {items.map((item) => (
                  <TableRow
                    key={item.id}
                    id={`sos-row-${item.id}`}
                    className={item.id === highlightId ? "bg-brand-50 dark:bg-brand-500/10" : undefined}
                  >
                    <TableCell className="px-5 py-4 text-start text-sm font-medium text-gray-800 dark:text-white/90">
                      {item.userName}
                    </TableCell>
                    <TableCell className="px-5 py-4 text-start text-sm text-gray-500 dark:text-gray-400">
                      {item.emergencyType ? emergencyTypeLabel[item.emergencyType] ?? item.emergencyType : "-"}
                    </TableCell>
                    <TableCell className="px-5 py-4 text-start text-sm text-gray-500 dark:text-gray-400">
                      {item.note ?? "-"}
                    </TableCell>
                    <TableCell className="px-5 py-4 text-start text-sm text-gray-500 dark:text-gray-400">
                      {item.location
                        ? `${item.location.latitude.toFixed(4)}, ${item.location.longitude.toFixed(4)}`
                        : "-"}
                    </TableCell>
                    <TableCell className="px-5 py-4 text-start text-sm text-gray-500 dark:text-gray-400">
                      {new Date(item.createdAt).toLocaleString("id-ID")}
                    </TableCell>
                    <TableCell className="px-5 py-4 text-start">
                      <Badge size="sm" color={statusColor[item.status] ?? "warning"}>
                        {item.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="px-5 py-4 text-start">
                      {item.status === "active" && (
                        <Button size="sm" onClick={() => handleResolve(item.id)} disabled={resolvingId === item.id}>
                          {resolvingId === item.id ? "Memproses..." : "Selesaikan"}
                        </Button>
                      )}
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
