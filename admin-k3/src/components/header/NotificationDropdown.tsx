import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { Dropdown } from "../ui/dropdown/Dropdown";
import { DropdownItem } from "../ui/dropdown/DropdownItem";
import { useAuth } from "../../context/AuthContext";
import { ROLES } from "../../constants/roles";
import { getRecentActivity, type AdminNotification } from "../../api/adminApi";

const TYPE_STYLES: Record<AdminNotification["type"], { bg: string; fg: string; label: string }> = {
  sos: { bg: "bg-error-50 dark:bg-error-500/15", fg: "text-error-600 dark:text-error-400", label: "SOS" },
  incident: {
    bg: "bg-warning-50 dark:bg-warning-500/15",
    fg: "text-warning-600 dark:text-warning-400",
    label: "Insiden",
  },
  attendance: {
    bg: "bg-success-50 dark:bg-success-500/15",
    fg: "text-success-600 dark:text-success-400",
    label: "Absensi",
  },
};

function typeIcon(type: AdminNotification["type"]) {
  if (type === "sos") {
    return (
      <path d="M10 2.5a1 1 0 0 1 1 1v6.5h-2V3.5a1 1 0 0 1 1-1Zm0 11a1.25 1.25 0 1 1 0 2.5 1.25 1.25 0 0 1 0-2.5Z" fill="currentColor" />
    );
  }
  if (type === "incident") {
    return (
      <path
        d="M10 2 1.5 17h17L10 2Zm0 5.5a1 1 0 0 1 1 1V12h-2V8.5a1 1 0 0 1 1-1ZM10 14.5a1 1 0 1 1 0 2 1 1 0 0 1 0-2Z"
        fill="currentColor"
      />
    );
  }
  return (
    <path
      d="M10 2a8 8 0 1 0 0 16 8 8 0 0 0 0-16Zm.75 4v4.19l3.15 1.87-.63 1.03-3.77-2.24V6h1.25Z"
      fill="currentColor"
    />
  );
}

function relativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 1) return "Baru saja";
  if (minutes < 60) return `${minutes} menit lalu`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} jam lalu`;
  const days = Math.floor(hours / 24);
  return `${days} hari lalu`;
}

function routeFor(item: AdminNotification): string {
  switch (item.type) {
    case "sos":
      return `/sos?highlight=${item.refId}`;
    case "incident":
      return `/incidents?highlight=${item.refId}`;
    case "attendance":
      return `/attendance?date=${item.subtitle}&highlight=${item.refId}`;
  }
}

const CAN_VIEW_ACTIVITY: string[] = [ROLES.SUPER_ADMIN, ROLES.HSE];

export default function NotificationDropdown() {
  const { role } = useAuth();
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);
  const [items, setItems] = useState<AdminNotification[]>([]);
  const [lastSeenAt, setLastSeenAt] = useState<string | null>(() => localStorage.getItem("notifLastSeenAt"));

  const canView = !!role && CAN_VIEW_ACTIVITY.includes(role);

  useEffect(() => {
    if (!canView) return;

    let isMounted = true;
    const fetchActivity = () => {
      getRecentActivity()
        .then((data) => isMounted && setItems(data))
        .catch(() => {});
    };

    fetchActivity();
    const interval = setInterval(fetchActivity, 30000);
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, [canView]);

  const notifying = canView && items.length > 0 && (!lastSeenAt || items[0].createdAt > lastSeenAt);

  function toggleDropdown() {
    setIsOpen((prev) => !prev);
  }

  function closeDropdown() {
    setIsOpen(false);
  }

  const handleBellClick = () => {
    toggleDropdown();
    if (items.length > 0) {
      localStorage.setItem("notifLastSeenAt", items[0].createdAt);
      setLastSeenAt(items[0].createdAt);
    }
  };

  const handleItemClick = (item: AdminNotification) => {
    closeDropdown();
    navigate(routeFor(item));
  };

  return (
    <div className="relative">
      <button
        className="relative flex items-center justify-center text-gray-500 transition-colors bg-white border border-gray-200 rounded-full dropdown-toggle hover:text-gray-700 h-11 w-11 hover:bg-gray-100 dark:border-gray-800 dark:bg-gray-900 dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-white"
        onClick={handleBellClick}
      >
        <span
          className={`absolute right-0 top-0.5 z-10 h-2 w-2 rounded-full bg-orange-400 ${
            !notifying ? "hidden" : "flex"
          }`}
        >
          <span className="absolute inline-flex w-full h-full bg-orange-400 rounded-full opacity-75 animate-ping"></span>
        </span>
        <svg className="fill-current" width="20" height="20" viewBox="0 0 20 20" xmlns="http://www.w3.org/2000/svg">
          <path
            fillRule="evenodd"
            clipRule="evenodd"
            d="M10.75 2.29248C10.75 1.87827 10.4143 1.54248 10 1.54248C9.58583 1.54248 9.25004 1.87827 9.25004 2.29248V2.83613C6.08266 3.20733 3.62504 5.9004 3.62504 9.16748V14.4591H3.33337C2.91916 14.4591 2.58337 14.7949 2.58337 15.2091C2.58337 15.6234 2.91916 15.9591 3.33337 15.9591H4.37504H15.625H16.6667C17.0809 15.9591 17.4167 15.6234 17.4167 15.2091C17.4167 14.7949 17.0809 14.4591 16.6667 14.4591H16.375V9.16748C16.375 5.9004 13.9174 3.20733 10.75 2.83613V2.29248ZM14.875 14.4591V9.16748C14.875 6.47509 12.6924 4.29248 10 4.29248C7.30765 4.29248 5.12504 6.47509 5.12504 9.16748V14.4591H14.875ZM8.00004 17.7085C8.00004 18.1228 8.33583 18.4585 8.75004 18.4585H11.25C11.6643 18.4585 12 18.1228 12 17.7085C12 17.2943 11.6643 16.9585 11.25 16.9585H8.75004C8.33583 16.9585 8.00004 17.2943 8.00004 17.7085Z"
            fill="currentColor"
          />
        </svg>
      </button>
      <Dropdown
        isOpen={isOpen}
        onClose={closeDropdown}
        className="absolute -right-[240px] mt-[17px] flex h-[480px] w-[350px] flex-col rounded-2xl border border-gray-200 bg-white p-3 shadow-theme-lg dark:border-gray-800 dark:bg-gray-dark sm:w-[361px] lg:right-0"
      >
        <div className="flex items-center justify-between pb-3 mb-3 border-b border-gray-100 dark:border-gray-700">
          <h5 className="text-lg font-semibold text-gray-800 dark:text-gray-200">Notifikasi</h5>
          <button
            onClick={toggleDropdown}
            className="text-gray-500 transition dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200"
          >
            <svg className="fill-current" width="24" height="24" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
              <path
                fillRule="evenodd"
                clipRule="evenodd"
                d="M6.21967 7.28131C5.92678 6.98841 5.92678 6.51354 6.21967 6.22065C6.51256 5.92775 6.98744 5.92775 7.28033 6.22065L11.999 10.9393L16.7176 6.22078C17.0105 5.92789 17.4854 5.92788 17.7782 6.22078C18.0711 6.51367 18.0711 6.98855 17.7782 7.28144L13.0597 12L17.7782 16.7186C18.0711 17.0115 18.0711 17.4863 17.7782 17.7792C17.4854 18.0721 17.0105 18.0721 16.7176 17.7792L11.999 13.0607L7.28033 17.7794C6.98744 18.0722 6.51256 18.0722 6.21967 17.7794C5.92678 17.4865 5.92678 17.0116 6.21967 16.7187L10.9384 12L6.21967 7.28131Z"
                fill="currentColor"
              />
            </svg>
          </button>
        </div>
        <ul className="flex flex-col h-auto overflow-y-auto custom-scrollbar">
          {!canView && (
            <li className="p-4 text-center text-sm text-gray-500 dark:text-gray-400">
              Tidak ada notifikasi untuk peran Anda.
            </li>
          )}
          {canView && items.length === 0 && (
            <li className="p-4 text-center text-sm text-gray-500 dark:text-gray-400">Belum ada aktivitas.</li>
          )}
          {items.map((item) => {
            const style = TYPE_STYLES[item.type];
            return (
              <li key={item.id}>
                <DropdownItem
                  onItemClick={() => handleItemClick(item)}
                  className="flex gap-3 rounded-lg border-b border-gray-100 p-3 px-4.5 py-3 hover:bg-gray-100 dark:border-gray-800 dark:hover:bg-white/5"
                >
                  <span
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${style.bg} ${style.fg}`}
                  >
                    <svg width="18" height="18" viewBox="0 0 20 20" xmlns="http://www.w3.org/2000/svg">
                      {typeIcon(item.type)}
                    </svg>
                  </span>

                  <span className="block text-left">
                    <span className="mb-1 block text-theme-sm text-gray-700 dark:text-gray-300">{item.title}</span>
                    <span className="flex items-center gap-2 text-gray-500 text-theme-xs dark:text-gray-400">
                      <span>{style.label}</span>
                      <span className="w-1 h-1 bg-gray-400 rounded-full"></span>
                      <span>{relativeTime(item.createdAt)}</span>
                    </span>
                  </span>
                </DropdownItem>
              </li>
            );
          })}
        </ul>
      </Dropdown>
    </div>
  );
}
