import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { errMsg } from "@/lib/use-profile";
import { CONSULT_HOURS, fmtSlot, nextWeekdays, torontoInstant } from "@/lib/time";
import { Empty, PageHead, Tag, fieldCls } from "@/components/fb/ui";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/consultation")({
  head: () => ({ meta: [
    { title: "Book a consultation — FoodBridge" },
    { name: "description", content: "Book a 1-hour consultation on pricing, packaging, labelling or launching your food business." },
    { property: "og:title", content: "Book a consultation — FoodBridge" },
    { property: "og:description", content: "Book 1:1 time with a FoodBridge advisor." },
  ] }),
  component: Consultation,
});

const TOPICS = ["Pricing & costing", "Packaging & labelling", "Food safety & licensing", "Finding buyers", "Launching a product", "Other"];
const MODES = ["Video call", "Phone", "In person"] as const;
const schema = z.object({ topic: z.enum(TOPICS as [string, ...string[]]), mode: z.enum(MODES), notes: z.string().trim().max(1000) });

function Consultation() {
  const qc = useQueryClient();
  const days = useMemo(() => nextWeekdays(10), []);
  const [day, setDay] = useState(days[0]!);
  const [slot, setSlot] = useState<string | null>(null);
  const [f, setF] = useState({ topic: TOPICS[0]!, mode: "Video call" as (typeof MODES)[number], notes: "" });

  const taken = useQuery({
    queryKey: ["consult-taken", days[0]],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("taken_consultation_times", { _from: new Date().toISOString(), _to: torontoInstant(days.at(-1)!, 23).toISOString() });
      if (error) throw error;
      return new Set((data ?? []).map((t) => new Date(t as string).getTime()));
    },
  });
  const mine = useQuery({
    queryKey: ["consultations"],
    queryFn: async () => {
      const { data, error } = await supabase.from("consultations").select("*").order("starts_at");
      if (error) throw error;
      return data;
    },
  });
  const book = useMutation({
    mutationFn: async () => {
      const r = schema.safeParse(f);
      if (!r.success) throw new Error(r.error.issues[0]?.message);
      if (!slot) throw new Error("Pick a time");
      const { error } = await supabase.rpc("book_consultation", { _starts: slot, _topic: r.data.topic, _mode: r.data.mode, _notes: r.data.notes });
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Consultation booked"); setSlot(null); setF({ ...f, notes: "" }); qc.invalidateQueries({ queryKey: ["consultations"] }); qc.invalidateQueries({ queryKey: ["consult-taken"] }); },
    onError: (e) => { toast.error(errMsg(e)); qc.invalidateQueries({ queryKey: ["consult-taken"] }); },
  });
  const cancel = useMutation({
    mutationFn: async (id: string) => { const { error } = await supabase.rpc("cancel_consultation", { _id: id }); if (error) throw error; },
    onSuccess: () => { toast.success("Consultation cancelled"); qc.invalidateQueries({ queryKey: ["consultations"] }); qc.invalidateQueries({ queryKey: ["consult-taken"] }); },
    onError: (e) => toast.error(errMsg(e)),
  });

  const minTime = Date.now() + 3600_000;
  const upcoming = (mine.data ?? []).filter((c) => c.status === "booked" && new Date(c.starts_at).getTime() > Date.now());

  return (
    <>
      <PageHead title="Consultation" sub="1-hour sessions, weekdays 9:00–17:00 (Toronto time)." />
      <section className="rounded-3xl border border-border bg-card p-5">
        <h2 className="mb-3 font-extrabold">1. Pick a day</h2>
        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
          {days.map((d) => {
            const dt = new Date(d + "T12:00:00Z");
            return (
              <button key={d} onClick={() => { setDay(d); setSlot(null); }}
                className={cn("shrink-0 rounded-2xl border px-4 py-2 text-center transition", d === day ? "border-primary bg-primary text-primary-foreground" : "border-border hover:bg-accent")}>
                <span className="block text-xs">{dt.toLocaleDateString("en-CA", { weekday: "short", timeZone: "UTC" })}</span>
                <b>{dt.toLocaleDateString("en-CA", { month: "short", day: "numeric", timeZone: "UTC" })}</b>
              </button>
            );
          })}
        </div>
        <h2 className="mt-5 mb-3 font-extrabold">2. Pick a time</h2>
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
          {CONSULT_HOURS.map((h) => {
            const at = torontoInstant(day, h);
            const off = at.getTime() < minTime || taken.data?.has(at.getTime());
            const iso = at.toISOString();
            return (
              <button key={h} disabled={off} onClick={() => setSlot(iso)}
                className={cn("rounded-xl border py-2 text-sm font-bold transition", slot === iso ? "border-cta bg-cta text-cta-foreground" : "border-border hover:bg-accent", off && "cursor-not-allowed line-through opacity-40")}>
                {h > 12 ? h - 12 : h}:00{h >= 12 ? "pm" : "am"}
              </button>
            );
          })}
        </div>
        <h2 className="mt-5 mb-3 font-extrabold">3. Details</h2>
        <div className="grid gap-2 sm:grid-cols-2">
          <select className={fieldCls} value={f.topic} onChange={(e) => setF({ ...f, topic: e.target.value })} aria-label="Topic">{TOPICS.map((t) => <option key={t}>{t}</option>)}</select>
          <select className={fieldCls} value={f.mode} onChange={(e) => setF({ ...f, mode: e.target.value as (typeof MODES)[number] })} aria-label="Meeting type">{MODES.map((t) => <option key={t}>{t}</option>)}</select>
          <textarea className={cn(fieldCls, "h-24 py-2 sm:col-span-2")} maxLength={1000} placeholder="What would you like help with? (optional)" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} />
        </div>
        <Button variant="cta" size="lg" className="mt-4 w-full sm:w-auto" disabled={!slot || book.isPending} onClick={() => book.mutate()}>
          {slot ? `Book ${fmtSlot(slot)}` : "Pick a time to book"}
        </Button>
      </section>

      <h2 className="mt-8 mb-3 text-xl font-extrabold">Your consultations</h2>
      {upcoming.length ? (
        <div className="grid gap-2">
          {upcoming.map((c) => (
            <div key={c.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4">
              <div className="min-w-0"><b>{fmtSlot(c.starts_at)}</b><p className="text-sm text-muted-foreground">{c.topic} · {c.mode}</p></div>
              <div className="flex items-center gap-2"><Tag>Booked</Tag><Button size="sm" variant="outline" onClick={() => cancel.mutate(c.id)}>Cancel</Button></div>
            </div>
          ))}
        </div>
      ) : <Empty>No upcoming consultations.</Empty>}
    </>
  );
}
