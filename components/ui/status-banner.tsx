import { AlertTriangle, CheckCircle2, Info, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";

interface StatusBannerProps {
  variant?: "info" | "success" | "warning" | "error";
  title?: string;
  message: string;
  className?: string;
}

const styles = {
  info: "border-indigo-500/30 bg-indigo-500/10 text-indigo-200",
  success: "border-emerald-500/30 bg-emerald-500/10 text-emerald-200",
  warning: "border-amber-500/30 bg-amber-500/10 text-amber-200",
  error: "border-red-500/30 bg-red-500/10 text-red-200",
};

const icons = {
  info: Info,
  success: CheckCircle2,
  warning: AlertTriangle,
  error: XCircle,
};

export function StatusBanner({
  variant = "info",
  title,
  message,
  className,
}: StatusBannerProps) {
  const Icon = icons[variant];
  return (
    <div
      role="status"
      className={cn(
        "flex items-start gap-3 rounded-lg border px-4 py-3 text-sm",
        styles[variant],
        className
      )}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="space-y-0.5">
        {title && <p className="font-medium">{title}</p>}
        <p className="opacity-90">{message}</p>
      </div>
    </div>
  );
}
