import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { CalendarClock, Home, LogOut, MapPin, Package, Receipt, UserRound, UtensilsCrossed } from "lucide-react";
import type { ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { ACCOUNT_TYPES, useProfile } from "@/lib/use-profile";
import { Logo } from "./Logo";
import { useAvatarUrl } from "@/lib/use-profile";
import { LivePill } from "./LivePill";
import { cn } from "@/lib/utils";
import { useApplyA11y } from "@/lib/use-a11y";

const NAV = [
  { to: "/dashboard", label: "Dashboard", icon: Home },
  { to: "/food", label: "Food", icon: UtensilsCrossed },
  { to: "/packaging", label: "Packaging", icon: Package },
  { to: "/consultation", label: "Consult", icon: CalendarClock },
  { to: "/gta", label: "Live GTA", icon: MapPin },
  { to: "/orders", label: "Orders", icon: Receipt },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const { data: p } = useProfile();
  const qc = useQueryClient();
  const navigate = useNavigate();
  useApplyA11y();

  async function signOut() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  return (
    <div className="min-h-screen pb-24 md:pb-10">
      <header className="sticky top-0 z-30 border-b border-border bg-card/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-2">
          <Link to="/dashboard" className="shrink-0"><Logo className="h-10 md:h-12" /></Link>
          <nav className="hidden min-w-0 flex-1 items-center gap-1 lg:flex">
            {NAV.map((n) => (
              <Link key={n.to} to={n.to}
                className={cn("rounded-full px-4 py-2 text-[15px] font-bold transition-colors",
                  path.startsWith(n.to) ? "bg-primary text-primary-foreground" : "text-foreground hover:bg-accent")}>
                {n.label}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex min-w-0 items-center gap-2">
            <LivePill className="hidden sm:inline-flex" />
            <Link to="/profile" className="flex min-w-0 items-center gap-2 rounded-full px-2 py-1 hover:bg-accent">
              <Avatar path={p?.avatar_path} />
              <span className="hidden min-w-0 leading-tight md:block">
                <b className="block truncate text-sm">{p?.display_name || p?.email?.split("@")[0]}</b>
                <small className="text-xs text-muted-foreground">{p ? ACCOUNT_TYPES[p.account_type as keyof typeof ACCOUNT_TYPES] : ""}</small>
              </span>
            </Link>
            <button onClick={signOut} aria-label="Sign out" title="Sign out" className="rounded-full p-2 hover:bg-accent">
              <LogOut className="h-5 w-5" />
            </button>
          </div>
        </div>
        <div className="flex justify-center pb-2 sm:hidden"><LivePill className="py-1 text-xs" /></div>
      </header>

      <main key={path} className="page-enter mx-auto max-w-6xl px-4 pt-5">{children}</main>

      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-6 border-t border-border bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden">
        {NAV.map((n) => {
          const on = path.startsWith(n.to);
          return (
            <Link key={n.to} to={n.to} className={cn("flex flex-col items-center gap-0.5 py-2 text-[11px] font-bold transition-colors", on ? "text-primary" : "text-muted-foreground")}>
              <span className={cn("grid h-8 w-12 place-items-center rounded-full transition-colors", on && "bg-secondary")}><n.icon className="h-5 w-5" /></span>
              {n.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

function Avatar({ path }: { path?: string | null | undefined }) {
  const url = useAvatarUrl(path);
  return url ? <img src={url} alt="" className="h-8 w-8 shrink-0 rounded-full object-cover" /> : <UserRound className="h-5 w-5 shrink-0" />;
}
