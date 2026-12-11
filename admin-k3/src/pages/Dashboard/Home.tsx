import { useEffect, useState } from "react";
import { Link } from "react-router";
import PageMeta from "../../components/common/PageMeta";
import StatCard from "../../components/dashboard/StatCard";
import { AlertHexaIcon, AlertIcon, GroupIcon, PaperPlaneIcon, TimeIcon } from "../../icons";
import Badge from "../../components/ui/badge/Badge";
import { Table, TableBody, TableCell, TableHeader, TableRow } from "../../components/ui/table";
import { useAuth } from "../../context/AuthContext";
import { ROLES, ROLE_LABELS } from "../../constants/roles";
import { getUsers, getAllSos, getAllAttendance } from "../../api/adminApi";
import { getIncidents, type Incident } from "../../api/incidentApi";
import { getBriefings } from "../../api/briefingApi";
import { getRegulations } from "../../api/regulationApi";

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

export default function Home() {
  const { user, role } = useAuth();
  const [isLoading, setIsLoading] = useState(true);
  const [userCount, setUserCount] = useState(0);
  const [activeSosCount, setActiveSosCount] = useState(0);
  const [attendanceTodayCount, setAttendanceTodayCount] = useState(0);
  const [pendingIncidentCount, setPendingIncidentCount] = useState(0);
  const [upcomingBriefingCount, setUpcomingBriefingCount] = useState(0);
  const [regulationCount, setRegulationCount] = useState(0);
  const [recentIncidents, setRecentIncidents] = useState<Incident[]>([]);

  useEffect(() => {
    let isMounted = true;

    const load = async () => {
      setIsLoading(true);
      try {
        const tasks: Promise<void>[] = [];

        if (role === ROLES.SUPER_ADMIN) {
          tasks.push(getUsers().then((items) => { if (isMounted) setUserCount(items.length); }));
        }
        if (role === ROLES.SUPER_ADMIN || role === ROLES.HSE) {
          tasks.push(
            getAllSos().then((items) => {
              if (isMounted) setActiveSosCount(items.filter((s) => s.status === "active").length);
            }),
          );
          tasks.push(
            getAllAttendance().then((items) => { if (isMounted) setAttendanceTodayCount(items.length); }),
          );
          tasks.push(
            getBriefings().then((data) => { if (isMounted) setUpcomingBriefingCount(data.upcoming.length); }),
          );
        }
        if (role === ROLES.SUPER_ADMIN || role === ROLES.DISNAKER) {
          tasks.push(getRegulations().then((items) => { if (isMounted) setRegulationCount(items.length); }));
        }

        tasks.push(
          getIncidents().then((items) => {
            if (!isMounted) return;
            setPendingIncidentCount(items.filter((i) => i.status !== "resolved").length);
            setRecentIncidents(items.slice(0, 5));
          }),
        );

        await Promise.all(tasks);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };

    load();
    return () => {
      isMounted = false;
    };
  }, [role]);

  return (
    <>
      <PageMeta title="Dashboard | MediasiK3 Admin" description="Ringkasan operasional K3 MediasiK3" />

      <div className="mb-6">
        <h1 className="text-title-sm font-semibold text-gray-800 dark:text-white/90">
          Halo, {user?.name ?? "Admin"} 👋
        </h1>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          {role ? ROLE_LABELS[role] : ""} — ringkasan operasional keselamatan kerja hari ini.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 md:gap-6">
        {role === ROLES.SUPER_ADMIN && (
          <StatCard
            icon={<GroupIcon className="size-6" />}
            label="Total Pengguna"
            value={userCount}
            color="brand"
            to="/users"
            isLoading={isLoading}
          />
        )}
        {(role === ROLES.SUPER_ADMIN || role === ROLES.HSE) && (
          <>
            <StatCard
              icon={<AlertIcon className="size-6" />}
              label="SOS Aktif"
              value={activeSosCount}
              color="error"
              to="/sos"
              isLoading={isLoading}
            />
            <StatCard
              icon={<TimeIcon className="size-6" />}
              label="Absensi Hari Ini"
              value={attendanceTodayCount}
              color="success"
              to="/attendance"
              isLoading={isLoading}
            />
            <StatCard
              icon={<PaperPlaneIcon className="size-6" />}
              label="Briefing Mendatang"
              value={upcomingBriefingCount}
              color="brand"
              to="/briefings"
              isLoading={isLoading}
            />
          </>
        )}
        <StatCard
          icon={<AlertHexaIcon className="size-6" />}
          label="Insiden Belum Selesai"
          value={pendingIncidentCount}
          color="warning"
          to="/incidents"
          isLoading={isLoading}
        />
        {role === ROLES.DISNAKER && (
          <StatCard
            icon={<AlertHexaIcon className="size-6" />}
            label="Regulasi & SOP"
            value={regulationCount}
            color="brand"
            to="/regulations"
            isLoading={isLoading}
          />
        )}
      </div>

      <div className="mt-6 overflow-hidden rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03]">
        <div className="flex items-center justify-between p-5">
          <h3 className="text-base font-semibold text-gray-800 dark:text-white/90">Laporan Insiden Terbaru</h3>
          <Link to="/incidents" className="text-sm text-brand-500 hover:text-brand-600">
            Lihat semua
          </Link>
        </div>
        <div className="max-w-full overflow-x-auto">
          <Table>
            <TableHeader className="border-t border-b border-gray-100 dark:border-white/[0.05]">
              <TableRow>
                <TableCell isHeader className="px-5 py-3 font-medium text-gray-500 text-start text-theme-xs dark:text-gray-400">
                  Tipe
                </TableCell>
                <TableCell isHeader className="px-5 py-3 font-medium text-gray-500 text-start text-theme-xs dark:text-gray-400">
                  Pelapor
                </TableCell>
                <TableCell isHeader className="px-5 py-3 font-medium text-gray-500 text-start text-theme-xs dark:text-gray-400">
                  Tingkat
                </TableCell>
                <TableCell isHeader className="px-5 py-3 font-medium text-gray-500 text-start text-theme-xs dark:text-gray-400">
                  Status
                </TableCell>
              </TableRow>
            </TableHeader>
            <TableBody className="divide-y divide-gray-100 dark:divide-white/[0.05]">
              {recentIncidents.length === 0 && !isLoading && (
                <TableRow>
                  <TableCell className="px-5 py-6 text-center text-sm text-gray-500 dark:text-gray-400">
                    Belum ada laporan insiden.
                  </TableCell>
                </TableRow>
              )}
              {recentIncidents.map((incident) => (
                <TableRow key={incident.id}>
                  <TableCell className="px-5 py-4 text-start text-sm font-medium text-gray-700 dark:text-gray-300">
                    {incident.type}
                  </TableCell>
                  <TableCell className="px-5 py-4 text-start text-sm text-gray-500 dark:text-gray-400">
                    {incident.reporterName ?? "-"}
                  </TableCell>
                  <TableCell className="px-5 py-4 text-start">
                    <Badge size="sm" color={severityColor[incident.severity] ?? "warning"}>
                      {incident.severity}
                    </Badge>
                  </TableCell>
                  <TableCell className="px-5 py-4 text-start">
                    <Badge size="sm" color={statusColor[incident.status] ?? "warning"}>
                      {incident.status}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>
    </>
  );
}
