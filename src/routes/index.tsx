import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { ArrowRight, CalendarClock, MapPin, Package, UtensilsCrossed } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/fb/Logo";
import { LivePill } from "@/components/fb/LivePill";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "FoodBridge — GTA food, packaging & consultations" },
      { name: "description", content: "Order from GTA food vendors, book packaging slots and consultations, and see live restaurants and machinery suppliers near you." },
      { property: "og:title", content: "FoodBridge — GTA food, packaging & consultations" },
      { property: "og:description", content: "Connecting small GTA food vendors with buyers, packaging partners and live local data." },
    ],
  }),
  component: Landing,
});

const FEATURES = [
  { icon: UtensilsCrossed, title: "Order local food", text: "Trays, sauces and baked goods from GTA vendors." },
  { icon: Package, title: "Book packaging", text: "Sealing, weighing and cartoning slots with partners." },
  { icon: CalendarClock, title: "Consultations", text: "Book 1:1 time for pricing, labelling or launch help." },
  { icon: MapPin, title: "Live GTA map data", text: "Real restaurants and machinery suppliers near you." },
];

function Landing() {
  const navigate = useNavigate();
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { if (data.session) navigate({ to: "/dashboard", replace: true }); });
  }, [navigate]);

  return (
    <div className="min-h-screen">
      <header className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
        <Logo className="h-12" />
        <div className="flex items-center gap-2">
          <LivePill className="hidden sm:inline-flex" />
          <Button asChild variant="outline" size="sm"><Link to="/auth">Sign in</Link></Button>
        </div>
      </header>
      <main className="page-enter mx-auto max-w-6xl px-4 pb-16">
        <div className="mt-2 flex justify-center sm:hidden"><LivePill /></div>
        <section className="band relative mt-6 overflow-hidden rounded-3xl px-6 py-12 text-center md:px-12 md:py-20">
          <h1 className="mx-auto max-w-3xl text-4xl font-extrabold leading-tight md:text-6xl">
            Connecting small vendors with bigger opportunities
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-band-muted md:text-lg">
            Food, packaging, buyers and expert advice across the Greater Toronto Area — on one bridge.
          </p>
          <Button asChild variant="cta" size="lg" className="mt-8">
            <Link to="/auth">Get started <ArrowRight /></Link>
          </Button>
          <svg className="pointer-events-none absolute inset-x-0 bottom-0 h-16 w-full opacity-60" viewBox="0 0 600 60" preserveAspectRatio="none" aria-hidden>
            <path d="M0 60Q300 -30 600 60" fill="none" stroke="var(--leaf)" strokeWidth="6" />
            <path d="M60 60Q300 10 540 60" fill="none" stroke="var(--cta)" strokeWidth="4" />
          </svg>
        </section>
        <section className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((f) => (
            <div key={f.title} className="rounded-2xl border border-border bg-card p-5 transition-transform hover:-translate-y-0.5">
              <f.icon className="h-6 w-6 text-cta" />
              <h3 className="mt-3 font-bold">{f.title}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{f.text}</p>
            </div>
          ))}
        </section>
      </main>
    </div>
  );
}
