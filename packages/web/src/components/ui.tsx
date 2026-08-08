import { useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from "react";
import { clsx } from "clsx";
import { Check, ChevronLeft, ChevronRight, Copy } from "lucide-react";

export function Button({
  variant = "primary",
  size = "md",
  className,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "ghost" | "danger" | "outline";
  size?: "sm" | "md";
}) {
  const base =
    "inline-flex items-center justify-center gap-1.5 rounded-md font-medium transition disabled:opacity-50 disabled:cursor-not-allowed";
  const variants = {
    primary: "bg-neutral-900 text-white hover:bg-neutral-700",
    outline: "border border-neutral-300 text-neutral-700 hover:bg-neutral-100",
    ghost: "text-neutral-600 hover:bg-neutral-100",
    danger: "bg-red-600 text-white hover:bg-red-500",
  };
  const sizes = { sm: "px-2.5 py-1 text-xs", md: "px-3.5 py-2 text-sm" };
  return <button className={clsx(base, variants[variant], sizes[size], className)} {...rest} />;
}

/** Square icon-only button. `label` drives the tooltip + accessible name. */
export function IconButton({
  label,
  variant = "ghost",
  size = "sm",
  className,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  label: string;
  variant?: "primary" | "ghost" | "danger" | "outline";
  size?: "sm" | "md";
}) {
  const base =
    "inline-flex items-center justify-center rounded-md transition disabled:opacity-50 disabled:cursor-not-allowed";
  const variants = {
    primary: "bg-neutral-900 text-white hover:bg-neutral-700",
    outline: "border border-neutral-300 text-neutral-700 hover:bg-neutral-100",
    ghost: "text-neutral-600 hover:bg-neutral-100",
    danger: "bg-red-600 text-white hover:bg-red-500",
  };
  const sizes = { sm: "h-7 w-7", md: "h-8 w-8" };
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      className={clsx(base, variants[variant], sizes[size], className)}
      {...rest}
    >
      {children}
    </button>
  );
}

export function Input({ className, ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={clsx(
        "w-full rounded-md border border-neutral-300 px-3 py-2 text-sm outline-none focus:border-neutral-500 focus:ring-1 focus:ring-neutral-400",
        className,
      )}
      {...rest}
    />
  );
}

export function Select({ className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={clsx(
        "rounded-md border border-neutral-300 px-3 py-2 text-sm outline-none focus:border-neutral-500",
        className,
      )}
      {...rest}
    >
      {children}
    </select>
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-neutral-500">{label}</span>
      {children}
    </label>
  );
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={clsx("rounded-lg border border-neutral-200 bg-white", className)}>{children}</div>
  );
}

export function Badge({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "green" | "amber" | "red" }) {
  const tones = {
    neutral: "bg-neutral-100 text-neutral-600",
    green: "bg-green-100 text-green-700",
    amber: "bg-amber-100 text-amber-700",
    red: "bg-red-100 text-red-700",
  };
  return (
    <span className={clsx("inline-flex items-center rounded px-1.5 py-0.5 text-xs font-medium", tones[tone])}>
      {children}
    </span>
  );
}

export function Empty({ text }: { text: string }) {
  return <div className="py-10 text-center text-sm text-neutral-400">{text}</div>;
}

/** Copy-to-clipboard button with a transient "Copied!" confirmation. Falls back to a
 *  hidden textarea + execCommand when the async Clipboard API is unavailable. */
export function CopyButton({
  value,
  label = "Copy",
  size = "sm",
  className,
}: {
  value: string;
  label?: string;
  size?: "sm" | "md";
  className?: string;
}) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = value;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand("copy");
      } catch {
        /* ignore */
      }
      document.body.removeChild(ta);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  }
  return (
    <IconButton label={copied ? "Copied" : label} variant="outline" size={size} className={className} onClick={copy}>
      {copied ? <Check size={15} className="text-green-600" /> : <Copy size={15} />}
    </IconButton>
  );
}

export function Spinner() {
  return <div className="animate-pulse text-sm text-neutral-400">Loading…</div>;
}

/** Compact Prev / windowed-numbers / Next pager, with an optional "rows per page"
 *  selector on the left. Hidden only when there's a single page AND no page-size
 *  control is provided. */
export function Pagination({
  page,
  totalPages,
  onChange,
  pageSize,
  pageSizeOptions = [10, 15, 20, 25, 30, 50, 100, 150],
  onPageSizeChange,
}: {
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
  pageSize?: number;
  pageSizeOptions?: number[];
  onPageSizeChange?: (size: number) => void;
}) {
  if (totalPages <= 1 && !onPageSizeChange) return null;
  const start = Math.max(1, page - 2);
  const end = Math.min(totalPages, start + 4);
  const pages: number[] = [];
  for (let p = start; p <= end; p++) pages.push(p);
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-2.5 text-sm">
      <div className="flex items-center gap-2 text-neutral-500">
        {onPageSizeChange && pageSize != null ? (
          <>
            <span className="hidden sm:inline">Rows per page</span>
            <select
              value={pageSize}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
              className="rounded-md border border-neutral-300 bg-white px-2 py-1 text-xs outline-none focus:border-neutral-500"
            >
              {pageSizeOptions.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </>
        ) : null}
      </div>
      <div className="flex items-center gap-1.5">
        <IconButton label="Previous page" variant="outline" size="sm" disabled={page <= 1} onClick={() => onChange(page - 1)}>
          <ChevronLeft size={16} />
        </IconButton>
        {pages.map((p) => (
          <Button
            key={p}
            size="sm"
            variant={p === page ? "primary" : "outline"}
            onClick={() => onChange(p)}
          >
            {p}
          </Button>
        ))}
        <IconButton
          label="Next page"
          variant="outline"
          size="sm"
          disabled={page >= totalPages}
          onClick={() => onChange(page + 1)}
        >
          <ChevronRight size={16} />
        </IconButton>
      </div>
    </div>
  );
}
