import { Link } from "react-router";

type StatCardColor = "brand" | "success" | "warning" | "error";

const iconWrapClasses: Record<StatCardColor, string> = {
  brand: "bg-brand-50 text-brand-500 dark:bg-brand-500/15 dark:text-brand-400",
  success: "bg-success-50 text-success-600 dark:bg-success-500/15 dark:text-success-500",
  warning: "bg-warning-50 text-warning-600 dark:bg-warning-500/15 dark:text-orange-400",
  error: "bg-error-50 text-error-600 dark:bg-error-500/15 dark:text-error-500",
};

export default function StatCard({
  icon,
  label,
  value,
  color = "brand",
  to,
  isLoading,
}: {
  icon: React.ReactNode;
  label: string;
  value: string | number;
  color?: StatCardColor;
  to?: string;
  isLoading?: boolean;
}) {
  const content = (
    <div className="rounded-2xl border border-gray-200 bg-white p-5 transition hover:shadow-theme-xs dark:border-gray-800 dark:bg-white/[0.03] md:p-6">
      <div className={`flex items-center justify-center w-12 h-12 rounded-xl ${iconWrapClasses[color]}`}>
        {icon}
      </div>
      <div className="mt-5">
        <span className="text-sm text-gray-500 dark:text-gray-400">{label}</span>
        <h4 className="mt-2 font-bold text-gray-800 text-title-sm dark:text-white/90">
          {isLoading ? "…" : value}
        </h4>
      </div>
    </div>
  );

  return to ? <Link to={to}>{content}</Link> : content;
}
