import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { errMsg, money, useProfile } from "@/lib/use-profile";
import { fmtSlot } from "@/lib/time";
import { Card, Empty, PageHead, Tag, fieldCls } from "@/components/fb/ui";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/packaging")({
  head: () => ({ meta: [
    { title: "Packaging services — FoodBridge" },
    { name: "description", content: "Book sealing, weighing and cartoning slots with GTA packaging partners." },
    { property: "og:title", content: "Packaging services — FoodBridge" },
    { property: "og:description", content: "Book packaging slots with GTA partners." },
  ] }),
  component: Packaging,
});

const TYPES = ["Sealing", "Weighing", "Cartoning", "Labelling", "Vacuum packing", "Bottling"];

function Packaging() {
  const { data: p } = useProfile();
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["services"],
    queryFn: async () => {
      const [svc, slots] = await Promise.all([
        supabase.rpc("browse_packaging_services"),
        supabase.from("service_slots").select("*"),
      ]);
      if (svc.error) throw svc.error;
      if (slots.error) throw slots.error;
      return (svc.data ?? []).map((s) => ({ ...s, service_slots: (slots.data ?? []).filter((x) => x.service_id === s.id) }));
    },
  });
  const book = useMutation({
    mutationFn: async (id: string) => { const { error } = await supabase.rpc("book_slot", { _slot: id }); if (error) throw error; },
    onSuccess: () => { toast.success("Slot booked — the partner will confirm"); qc.invalidateQueries({ queryKey: ["services"] }); },
    onError: (e) => { toast.error(errMsg(e)); qc.invalidateQueries({ queryKey: ["services"] }); },
  });
  const confirm = useMutation({
    mutationFn: async (id: string) => { const { error } = await supabase.rpc("confirm_slot", { _slot: id }); if (error) throw error; },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["services"] }),
    onError: (e) => toast.error(errMsg(e)),
  });
  const now = Date.now();
  const services = q.data ?? [];
  const myBookings = services.flatMap((s) => s.service_slots.filter((sl) => sl.booked_by === p?.id).map((sl) => ({ ...sl, s })));
  const mine = services.filter((s) => s.is_mine);

  return (
    <>
      <PageHead title="Packaging" sub="Plus a 10% booking fee, paid to the partner on the day." />
      {q.isLoading ? null : !services.length ? <Empty>No packaging partners yet.</Empty> : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {services.map((s) => {
            const open = s.service_slots.filter((x) => !x.booked_by && new Date(x.starts_at).getTime() > now).sort((a, b) => a.starts_at.localeCompare(b.starts_at));
            return (
              <Card key={s.id}>
                <div className="flex items-start justify-between gap-2"><h3 className="font-bold">{s.service_type}</h3><Tag>{s.area}</Tag></div>
                <p className="text-sm text-muted-foreground">{s.partner_name}</p>
                <b>{money(Number(s.price))} per session</b>
                <div className="mt-auto grid gap-1.5 pt-2">
                  {open.length ? open.map((sl) => (
                    <Button key={sl.id} variant="outline" size="sm" disabled={s.is_mine || book.isPending} onClick={() => book.mutate(sl.id)}>Book {fmtSlot(sl.starts_at)}</Button>
                  )) : <span className="text-sm text-muted-foreground">No open slots</span>}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <h2 className="mt-8 mb-3 text-xl font-extrabold">Your bookings</h2>
      {myBookings.length ? (
        <div className="grid gap-2">{myBookings.map((b) => (
          <div key={b.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-card p-4">
            <span className="min-w-0">{b.s.service_type} · {b.s.partner_name} · {fmtSlot(b.starts_at)}</span>
            <Tag warn={!b.confirmed}>{b.confirmed ? "Confirmed" : "Awaiting confirmation"}</Tag>
          </div>
        ))}</div>
      ) : <Empty>No packaging bookings yet.</Empty>}

      {p?.account_type === "partner" && (
        <>
          <h2 className="mt-10 mb-3 text-xl font-extrabold">My services</h2>
          <PartnerTools partner={p.business || p.display_name || "My studio"} area={p.area} services={mine} onConfirm={(id) => confirm.mutate(id)} />
        </>
      )}
    </>
  );
}

type Svc = { id: string; service_type: string; service_slots: { id: string; starts_at: string; booked_by: string | null; confirmed: boolean }[] };

function PartnerTools({ partner, area, services, onConfirm }: { partner: string; area: string; services: Svc[]; onConfirm: (id: string) => void }) {
  const qc = useQueryClient();
  const [f, setF] = useState({ type: TYPES[0]!, price: "" });
  const [slot, setSlot] = useState<Record<string, string>>({});
  async function addService(e: React.FormEvent) {
    e.preventDefault();
    const r = z.coerce.number().positive().max(99999).safeParse(f.price);
    if (!r.success) { toast.error("Enter a valid price"); return; }
    const { data: u } = await supabase.auth.getUser();
    const { error } = await supabase.from("packaging_services").insert({ owner_id: u.user!.id, partner_name: partner.slice(0, 100), service_type: f.type, area, price: r.data });
    if (error) { toast.error(errMsg(error)); return; }
    toast.success("Service added"); setF({ ...f, price: "" }); qc.invalidateQueries({ queryKey: ["services"] });
  }
  async function addSlot(id: string) {
    const v = slot[id];
    if (!v || new Date(v).getTime() < Date.now()) { toast.error("Pick a future date and time"); return; }
    const { error } = await supabase.from("service_slots").insert({ service_id: id, starts_at: new Date(v).toISOString() });
    if (error) { toast.error(errMsg(error)); return; }
    toast.success("Slot opened"); qc.invalidateQueries({ queryKey: ["services"] });
  }
  return (
    <div className="grid gap-3">
      <form onSubmit={addService} className="grid gap-2 rounded-2xl border border-border bg-card p-4 sm:grid-cols-[1fr_1fr_auto]">
        <select className={fieldCls} value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}>{TYPES.map((t) => <option key={t}>{t}</option>)}</select>
        <input className={fieldCls} type="number" step="0.01" placeholder="Price per session" value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} />
        <Button variant="cta">Add service</Button>
      </form>
      {services.map((s) => (
        <div key={s.id} className="rounded-2xl border border-border bg-card p-4">
          <b>{s.service_type}</b>
          <div className="mt-2 flex flex-wrap gap-2">
            <input type="datetime-local" className={`${fieldCls} sm:w-60`} value={slot[s.id] ?? ""} onChange={(e) => setSlot({ ...slot, [s.id]: e.target.value })} />
            <Button variant="outline" onClick={() => addSlot(s.id)}>Open slot</Button>
          </div>
          <div className="mt-3 grid gap-1.5">
            {s.service_slots.filter((x) => x.booked_by).map((x) => (
              <div key={x.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span>Booked · {fmtSlot(x.starts_at)}</span>
                {x.confirmed ? <Tag>Confirmed</Tag> : <Button size="sm" onClick={() => onConfirm(x.id)}>Confirm</Button>}
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
