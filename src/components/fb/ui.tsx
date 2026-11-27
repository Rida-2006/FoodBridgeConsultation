import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function PageHead({ title, sub, right }: { title: string; sub?: string | undefined; right?: ReactNode }) {
  return (
    <div className="mb-5 grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3">
      <div className="min-w-0">
        <h1 className="truncate text-3xl font-extrabold md:text-4xl">{title}</h1>
        {sub && <p className="mt-1 text-sm text-muted-foreground">{sub}</p>}
      </div>
      {right}
    </div>
  );
}
export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn("flex min-w-0 flex-col gap-2 rounded-2xl border border-border bg-card p-4 transition-shadow hover:shadow-soft", className)}>{children}</div>;
}
export function Tag({ children, warn }: { children: ReactNode; warn?: boolean }) {
  return <span className={cn("inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold", warn ? "bg-sun/30 text-foreground" : "bg-secondary text-secondary-foreground")}>{children}</span>;
}
export function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">{children}</p>;
}
export const fieldCls = "h-10 w-full rounded-xl border border-input bg-card px-3 text-sm outline-none transition focus:ring-2 focus:ring-ring";
