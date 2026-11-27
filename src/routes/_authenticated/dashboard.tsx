import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { CalendarClock, MapPin, Package, UtensilsCrossed } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { money, useProfile } from "@/lib/use-profile";
import { LivePill } from "@/components/fb/LivePill";
import { Button } from "@/components/ui/button";
import { OnboardingCard } from "@/components/fb/Onboarding";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: [
    { title: "Dashboard — FoodBridge" },
    { name: "description", content: "Your FoodBridge orders, bookings and consultations at a glance." },
    { property: "og:title", content: "Dashboard — FoodBridge" },
    { property: "og:description", content: "Your FoodBridge activity at a glance." },
  ] }),
  component: Dashboard,
});

function Dashboard() {
  const { data: p } = useProfile();
  const stats = useQuery({
    queryKey: ["dash-stats"],
    queryFn: async () => {
      const now = new Date().toISOString();
      const [f, s, o, c] = await Promise.all([
        supabase.from("food_listings").select("id", { count: "exact", head: true }).eq("active", true).gt("qty", 0),
        supabase.from("service_slots").select("id", { count: "exact", head: true }).is("booked_by", null).gt("starts_at", now),
        supabase.from("orders").select("total,item_name,order_no,created_at").order("created_at", { ascending: false }).limit(5),
        supabase.from("consultations").select("id", { count: "exact", head: true }).eq("status", "booked").gt("starts_at", now),
      ]);
      return { food: f.count ?? 0, slots: s.count ?? 0, orders: o.data ?? [], consults: c.count ?? 0 };
    },
  });
  const first = (p?.display_name || p?.email?.split("@")[0] || "there").split(" ")[0];

  return (
    <>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <div className="min-w-0">
          <h1 className="truncate text-3xl font-extrabold md:text-5xl">Hi, {first}</h1>
          <p className="text-muted-foreground">Welcome to FoodBridge</p>
        </div>
        <LivePill className="hidden md:inline-flex" />
      </div>
      {p && !p.onboarded && <OnboardingCard />}
      <section className="band mt-5 rounded-3xl p-6 md:p-8">
        <h2 className="text-xl font-extrabold md:text-2xl">Food, packaging and buyers on one bridge</h2>
        <div className="mt-5 grid grid-cols-2 gap-4 md:grid-cols-4">
          {[["Food listings", stats.data?.food], ["Open packaging slots", stats.data?.slots], ["Recent orders", stats.data?.orders.length], ["Upcoming consultations", stats.data?.consults]].map(([l, v]) => (
            <div key={l as string}><b className="block text-3xl tabular-nums text-sun">{v ?? "–"}</b><span className="text-sm text-band-muted">{l}</span></div>
          ))}
        </div>
      </section>
      <section className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { to: "/food", icon: UtensilsCrossed, t: "Browse food" },
          { to: "/packaging", icon: Package, t: "Book packaging" },
          { to: "/consultation", icon: CalendarClock, t: "Book a consultation" },
          { to: "/gta", icon: MapPin, t: "Live GTA places" },
        ].map((x) => (
          <Link key={x.to} to={x.to} className="flex items-center gap-3 rounded-2xl border border-border bg-card p-4 font-bold transition hover:-translate-y-0.5 hover:shadow-soft">
            <span className="grid h-10 w-10 place-items-center rounded-full bg-secondary"><x.icon className="h-5 w-5 text-primary" /></span>{x.t}
          </Link>
        ))}
      </section>
      <h2 className="mt-8 mb-3 text-xl font-extrabold">Recent orders</h2>
      {stats.data?.orders.length ? (
        <div className="grid gap-2">
          {stats.data.orders.map((o) => (
            <div key={o.order_no} className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4">
              <span className="min-w-0 truncate">#{o.order_no} · {o.item_name}</span><b>{money(o.total)}</b>
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
          No orders yet. <Button asChild variant="link"><Link to="/food">Browse food</Link></Button>
        </div>
      )}
    </>
  );
}
