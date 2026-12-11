import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import PageBreadcrumb from "../../components/common/PageBreadCrumb";
import ComponentCard from "../../components/common/ComponentCard";
import PageMeta from "../../components/common/PageMeta";
import { Table, TableBody, TableCell, TableHeader, TableRow } from "../../components/ui/table";
import Badge from "../../components/ui/badge/Badge";
import Button from "../../components/ui/button/Button";
import { Modal } from "../../components/ui/modal";
import { useModal } from "../../hooks/useModal";
import {
  getIncidents,
  getIncidentDetail,
  updateIncidentStatus,
  escalateIncident,
  type Incident,
  type IncidentDetail,
} from "../../api/incidentApi";
import { useAuth } from "../../context/AuthContext";
import { ROLES } from "../../constants/roles";

const severityColor: Record<string, "success" | "warning" | "error"> = {
  low: "success",
  medium: "warning",
  high: "error",
};

const statusColor: Record<string, "success" | "warning" | "error"> = {
  reported: "error",
  in_review: "warning",
  resolved: "success",
};

const statusLabel: Record<string, string> = {
  reported: "Laporan Diterima",
  in_review: "Sedang Ditinjau",
  resolved: "Diselesaikan",
};

const NEXT_STATUS: Record<string, "in_review" | "resolved" | null> = {
  reported: "in_review",
  in_review: "resolved",
  resolved: null,
};

export default function IncidentManagement() {
  const { role } = useAuth();
  const canEscalate = role === ROLES.HSE || role === ROLES.SUPER_ADMIN;
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [detail, setDetail] = useState<IncidentDetail | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);
  const [isEscalating, setIsEscalating] = useState(false);
  const { isOpen, openModal, closeModal } = useModal();
  const [searchParams, setSearchParams] = useSearchParams();

  const fetchIncidents = async () => {
    setIsLoading(true);
    try {
      setIncidents(await getIncidents());
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchIncidents();
  }, []);

  const handleViewDetail = async (id: number) => {
    const data = await getIncidentDetail(id);
    setDetail(data);
    openModal();
  };

  // Coming from a notification click ("direct ke setiap issuenya") — open
  // that specific incident's detail modal, then drop the param so refreshing
  // doesn't keep re-opening it.
  useEffect(() => {
    const highlight = searchParams.get("highlight");
    if (!highlight) return;
    handleViewDetail(Number(highlight));
    const next = new URLSearchParams(searchParams);
    next.delete("highlight");
    setSearchParams(next, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const handleAdvanceStatus = async () => {
    if (!detail) return;
    const next = NEXT_STATUS[detail.status];
    if (!next) return;
    setIsUpdating(true);
    try {
      const updated = await updateIncidentStatus(detail.id, next);
      setDetail(updated);
      await fetchIncidents();
    } finally {
      setIsUpdating(false);
    }
  };

  const handleEscalate = async () => {
    if (!detail) return;
    setIsEscalating(true);
    try {
      const updated = await escalateIncident(detail.id);
      setDetail(updated);
      await fetchIncidents();
    } finally {
      setIsEscalating(false);
    }
  };

  return (
    <>
      <PageMeta title="Laporan Insiden | MediasiK3 Admin" description="Kelola tindak lanjut laporan insiden K3" />
      <PageBreadcrumb pageTitle="Laporan Insiden" />

      <ComponentCard title="Daftar Insiden" desc="Tinjau dan perbarui status penanganan laporan insiden">
        <div className="overflow-hidden rounded-xl border border-gray-200 dark:border-white/[0.05]">
          <div className="max-w-full overflow-x-auto">
            <Table>
              <TableHeader className="border-b border-gray-100 dark:border-white/[0.05]">
                <TableRow>
                  <TableCell isHeader className="px-5 py-3 font-medium text-gray-500 text-start text-theme-xs dark:text-gray-400">
                    Tipe
                  </TableCell>
                  <TableCell isHeader className="px-5 py-3 font-medium text-gray-500 text-start text-theme-xs dark:text-gray-400">
                    Pelapor
                  </TableCell>
                  <TableCell isHeader className="px-5 py-3 font-medium text-gray-500 text-start text-theme-xs dark:text-gray-400">
                    Waktu Kejadian
                  </TableCell>
                  <TableCell isHeader className="px-5 py-3 font-medium text-gray-500 text-start text-theme-xs dark:text-gray-400">
                    Tingkat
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
                {!isLoading && incidents.length === 0 && (
                  <TableRow>
                    <TableCell className="px-5 py-6 text-center text-sm text-gray-500 dark:text-gray-400">
                      Belum ada laporan insiden.
                    </TableCell>
                  </TableRow>
                )}
                {incidents.map((incident) => (
                  <TableRow key={incident.id}>
                    <TableCell className="px-5 py-4 text-start text-sm font-medium text-gray-800 dark:text-white/90">
                      {incident.type}
                    </TableCell>
                    <TableCell className="px-5 py-4 text-start text-sm text-gray-500 dark:text-gray-400">
                      {incident.reporterName ?? "-"}
                    </TableCell>
                    <TableCell className="px-5 py-4 text-start text-sm text-gray-500 dark:text-gray-400">
                      {new Date(incident.occurredAt).toLocaleString("id-ID")}
                    </TableCell>
                    <TableCell className="px-5 py-4 text-start">
                      <Badge size="sm" color={severityColor[incident.severity] ?? "warning"}>
                        {incident.severity}
                      </Badge>
                    </TableCell>
                    <TableCell className="px-5 py-4 text-start">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge size="sm" color={statusColor[incident.status] ?? "warning"}>
                          {statusLabel[incident.status] ?? incident.status}
                        </Badge>
                        {incident.escalatedToDisnaker && (
                          <Badge size="sm" color="primary">
                            &rarr; Disnaker
                          </Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="px-5 py-4 text-start">
                      <Button size="sm" variant="outline" onClick={() => handleViewDetail(incident.id)}>
                        Detail
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      </ComponentCard>

      <Modal isOpen={isOpen} onClose={closeModal} className="max-w-[600px] m-4">
        <div className="relative w-full p-4 overflow-y-auto bg-white no-scrollbar rounded-3xl dark:bg-gray-900 lg:p-8">
          {detail && (
            <>
              <div className="flex items-start justify-between mb-4">
                <div>
                  <h4 className="text-xl font-semibold text-gray-800 dark:text-white/90">{detail.type}</h4>
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    Dilaporkan oleh {detail.reporterName ?? "-"}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1.5">
                  <Badge color={statusColor[detail.status] ?? "warning"}>{statusLabel[detail.status]}</Badge>
                  {detail.escalatedToDisnaker && (
                    <Badge size="sm" color="primary">
                      &rarr; Disnaker
                    </Badge>
                  )}
                </div>
              </div>

              <p className="text-sm text-gray-700 dark:text-gray-300 mb-4">{detail.description}</p>

              {detail.locationDetail && (
                <p className="text-sm text-gray-700 dark:text-gray-300 mb-2">
                  <span className="font-medium text-gray-500 dark:text-gray-400">Lokasi Kejadian: </span>
                  {detail.locationDetail}
                </p>
              )}
              {detail.bodyPartAffected && (
                <p className="text-sm text-gray-700 dark:text-gray-300 mb-2">
                  <span className="font-medium text-gray-500 dark:text-gray-400">Bagian Tubuh Terdampak: </span>
                  {detail.bodyPartAffected}
                </p>
              )}
              {detail.firstAidAction && (
                <p className="text-sm text-gray-700 dark:text-gray-300 mb-4">
                  <span className="font-medium text-gray-500 dark:text-gray-400">Pertolongan yang Sudah Dilakukan: </span>
                  {detail.firstAidAction}
                </p>
              )}

              {detail.photoUri && (
                <img src={detail.photoUri} alt="Bukti insiden" className="mb-4 max-h-64 w-full rounded-lg object-cover" />
              )}

              {detail.location && (
                <p className="text-xs text-gray-400 mb-4">
                  Lokasi GPS: {detail.location.latitude.toFixed(4)}, {detail.location.longitude.toFixed(4)}
                </p>
              )}

              <div className="mb-4">
                <h5 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Riwayat</h5>
                <ul className="space-y-1.5">
                  {detail.timeline.map((entry, index) => (
                    <li key={index} className="text-xs text-gray-500 dark:text-gray-400">
                      {new Date(entry.timestamp).toLocaleString("id-ID")} — {entry.label}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="flex items-center gap-3 justify-end">
                <Button size="sm" variant="outline" onClick={closeModal}>
                  Tutup
                </Button>
                {canEscalate && !detail.escalatedToDisnaker && (
                  <Button size="sm" variant="outline" onClick={handleEscalate} disabled={isEscalating}>
                    {isEscalating ? "Memproses..." : "Tindak Lanjuti ke Disnaker"}
                  </Button>
                )}
                {NEXT_STATUS[detail.status] && (
                  <Button size="sm" onClick={handleAdvanceStatus} disabled={isUpdating}>
                    {isUpdating
                      ? "Memproses..."
                      : `Tandai ${statusLabel[NEXT_STATUS[detail.status] as string]}`}
                  </Button>
                )}
              </div>
            </>
          )}
        </div>
      </Modal>
    </>
  );
}
