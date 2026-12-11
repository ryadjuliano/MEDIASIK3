import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import PageBreadcrumb from "../../components/common/PageBreadCrumb";
import ComponentCard from "../../components/common/ComponentCard";
import PageMeta from "../../components/common/PageMeta";
import { Table, TableBody, TableCell, TableHeader, TableRow } from "../../components/ui/table";
import Badge from "../../components/ui/badge/Badge";
import Input from "../../components/form/input/InputField";
import Label from "../../components/form/Label";
import { getAllAttendance, type AdminAttendance } from "../../api/adminApi";

const todayIso = () => new Date().toISOString().slice(0, 10);

const formatTime = (value: string | null) => {
  if (!value) return "-";
  return new Date(value).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
};

export default function AttendanceMonitoring() {
  const [searchParams] = useSearchParams();
  const [date, setDate] = useState(searchParams.get("date") || todayIso());
  const [items, setItems] = useState<AdminAttendance[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const highlightId = searchParams.get("highlight") ? Number(searchParams.get("highlight")) : null;

  useEffect(() => {
    let isMounted = true;
    setIsLoading(true);
    getAllAttendance(date)
      .then((data) => isMounted && setItems(data))
      .finally(() => isMounted && setIsLoading(false));
    return () => {
      isMounted = false;
    };
  }, [date]);

  // Coming from a notification click — scroll straight to that check-in.
  useEffect(() => {
    if (!highlightId || items.length === 0) return;
    document
      .getElementById(`attendance-row-${highlightId}`)
      ?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [highlightId, items]);

  const checkedInCount = items.filter((i) => i.checkInTime).length;
  const checkedOutCount = items.filter((i) => i.checkOutTime).length;

  return (
    <>
      <PageMeta title="Absensi | MediasiK3 Admin" description="Monitoring kehadiran pekerja las" />
      <PageBreadcrumb pageTitle="Absensi" />

      <ComponentCard
        title="Rekap Absensi"
        desc={`${checkedInCount} check-in, ${checkedOutCount} check-out pada tanggal terpilih`}
      >
        <div className="mb-4 max-w-xs">
          <Label>Tanggal</Label>
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>

        <div className="overflow-hidden rounded-xl border border-gray-200 dark:border-white/[0.05]">
          <div className="max-w-full overflow-x-auto">
            <Table>
              <TableHeader className="border-b border-gray-100 dark:border-white/[0.05]">
                <TableRow>
                  <TableCell isHeader className="px-5 py-3 font-medium text-gray-500 text-start text-theme-xs dark:text-gray-400">
                    Nama
                  </TableCell>
                  <TableCell isHeader className="px-5 py-3 font-medium text-gray-500 text-start text-theme-xs dark:text-gray-400">
                    Check-in
                  </TableCell>
                  <TableCell isHeader className="px-5 py-3 font-medium text-gray-500 text-start text-theme-xs dark:text-gray-400">
                    Check-out
                  </TableCell>
                  <TableCell isHeader className="px-5 py-3 font-medium text-gray-500 text-start text-theme-xs dark:text-gray-400">
                    Status
                  </TableCell>
                </TableRow>
              </TableHeader>
              <TableBody className="divide-y divide-gray-100 dark:divide-white/[0.05]">
                {!isLoading && items.length === 0 && (
                  <TableRow>
                    <TableCell className="px-5 py-6 text-center text-sm text-gray-500 dark:text-gray-400">
                      Belum ada absensi pada tanggal ini.
                    </TableCell>
                  </TableRow>
                )}
                {items.map((item) => (
                  <TableRow
                    key={item.id}
                    id={`attendance-row-${item.id}`}
                    className={item.id === highlightId ? "bg-brand-50 dark:bg-brand-500/10" : undefined}
                  >
                    <TableCell className="px-5 py-4 text-start text-sm font-medium text-gray-800 dark:text-white/90">
                      {item.userName}
                    </TableCell>
                    <TableCell className="px-5 py-4 text-start text-sm text-gray-500 dark:text-gray-400">
                      {formatTime(item.checkInTime)}
                    </TableCell>
                    <TableCell className="px-5 py-4 text-start text-sm text-gray-500 dark:text-gray-400">
                      {formatTime(item.checkOutTime)}
                    </TableCell>
                    <TableCell className="px-5 py-4 text-start">
                      <Badge size="sm" color={item.checkOutTime ? "success" : item.checkInTime ? "warning" : "error"}>
                        {item.checkOutTime ? "Selesai" : item.checkInTime ? "Sedang Bertugas" : "Belum Hadir"}
                      </Badge>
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
