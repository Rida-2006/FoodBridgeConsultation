import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { Minus, Plus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { AREAS, errMsg, money, useProfile } from "@/lib/use-profile";
import { Card, Empty, PageHead, Tag, fieldCls } from "@/components/fb/ui";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export const Route = createFileRoute("/_authenticated/food")({
  head: () => ({ meta: [
    { title: "Food marketplace — FoodBridge" },
    { name: "description", content: "Order trays, sauces and baked goods from GTA food vendors." },
    { property: "og:title", content: "Food marketplace — FoodBridge" },
    { property: "og:description", content: "Order from GTA food vendors." },
  ] }),
  component: Food,
});

const CATS = ["Baked goods", "Prepared meals", "Snacks", "Sauces & spices", "Beverages", "Desserts", "Produce", "Other"];

function Food() {
  const { data: p } = useProfile();
  const qc = useQueryClient();
  const [f, setF] = useState({ q: "", area: "", cat: "", max: "" });
  const [qty, setQty] = useState<Record<string, number>>({});
  const list = useQuery({
    queryKey: ["listings"],
    queryFn: async () => {
      const { data, error } = await supabase.from("food_listings").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
  const order = useMutation({
    mutationFn: async ({ id, n }: { id: string; n: number }) => {
      const { error } = await supabase.rpc("place_order", { _listing: id, _qty: n });
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Order placed"); qc.invalidateQueries(); },
    onError: (e) => toast.error(errMsg(e)),
  });
  const toggle = useMutation({
    mutationFn: async ({ id, active }: { id: string; active: boolean }) => {
      const { error } = await supabase.from("food_listings").update({ active }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["listings"] }),
    onError: (e) => toast.error(errMsg(e)),
  });

  const rows = (list.data ?? []).filter((x) => x.active &&
    (!f.q || (x.name + " " + x.vendor_name).toLowerCase().includes(f.q.toLowerCase())) &&
    (!f.area || x.area === f.area) && (!f.cat || x.category === f.cat) && (!f.max || Number(x.price) <= +f.max));
  const mine = (list.data ?? []).filter((x) => x.owner_id === p?.id);

  return (
    <>
      <PageHead title="Food" sub="Prices include a 5% FoodBridge fee at checkout." />
      <div className="mb-5 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <input className={fieldCls} placeholder="Search food or vendor" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} />
        <select className={fieldCls} value={f.area} onChange={(e) => setF({ ...f, area: e.target.value })} aria-label="Area"><option value="">All areas</option>{AREAS.map((a) => <option key={a}>{a}</option>)}</select>
        <select className={fieldCls} value={f.cat} onChange={(e) => setF({ ...f, cat: e.target.value })} aria-label="Category"><option value="">All categories</option>{CATS.map((a) => <option key={a}>{a}</option>)}</select>
        <input className={fieldCls} type="number" min="0" placeholder="Max price" value={f.max} onChange={(e) => setF({ ...f, max: e.target.value })} />
      </div>
      {list.isLoading ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-48 rounded-2xl" />)}</div>
      ) : !rows.length ? <Empty>Nothing matches. Clear a filter or raise the max price.</Empty> : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((x) => {
            const n = qty[x.id] ?? 1, own = x.owner_id === p?.id;
            return (
              <Card key={x.id}>
                <div className="flex items-start justify-between gap-2"><h3 className="font-bold">{x.name}</h3><Tag>{x.category}</Tag></div>
                <p className="text-sm text-muted-foreground">{x.vendor_name} · {x.area}</p>
                <div className="flex items-center justify-between"><b>{money(Number(x.price))} / {x.unit}</b><Tag warn={!x.qty}>{x.qty ? `${x.qty} available` : "Sold out"}</Tag></div>
                {!own && (
                  <div className="mt-auto flex items-center gap-2 pt-2">
                    <div className="flex items-center rounded-full border border-border">
                      <button className="p-2" aria-label="Less" onClick={() => setQty({ ...qty, [x.id]: Math.max(1, n - 1) })}><Minus className="h-4 w-4" /></button>
                      <span className="w-6 text-center text-sm font-bold tabular-nums">{n}</span>
                      <button className="p-2" aria-label="More" onClick={() => setQty({ ...qty, [x.id]: Math.min(x.qty, n + 1) })}><Plus className="h-4 w-4" /></button>
                    </div>
                    <Button variant="cta" className="flex-1" disabled={!x.qty || order.isPending} onClick={() => order.mutate({ id: x.id, n })}>
                      Order · {money(Number(x.price) * n * 1.05)}
                    </Button>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {p?.account_type === "vendor" && (
        <>
          <h2 className="mt-10 mb-3 text-xl font-extrabold">My products</h2>
          <NewListing vendor={p.business || p.display_name || "My kitchen"} area={p.area} />
          <div className="mt-3 grid gap-2">
            {mine.map((x) => (
              <div key={x.id} className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-card p-3">
                <span className="min-w-0 truncate">{x.name} · {x.qty} left · {money(Number(x.price))}</span>
                <Button size="sm" variant="outline" onClick={() => toggle.mutate({ id: x.id, active: !x.active })}>{x.active ? "Hide" : "Show"}</Button>
              </div>
            ))}
          </div>
        </>
      )}
    </>
  );
}

const listingSchema = z.object({
  name: z.string().trim().min(2, "Name is too short").max(100),
  category: z.string(), unit: z.string().trim().min(1).max(20),
  price: z.coerce.number().positive("Price must be above 0").max(99999),
  qty: z.coerce.number().int().min(1, "Quantity must be at least 1").max(100000),
});

function NewListing({ vendor, area }: { vendor: string; area: string }) {
  const qc = useQueryClient();
  const [f, setF] = useState({ name: "", category: CATS[0]!, unit: "item", price: "", qty: "" });
  async function add(e: React.FormEvent) {
    e.preventDefault();
    const r = listingSchema.safeParse(f);
    if (!r.success) { toast.error(r.error.issues[0]?.message); return; }
    const { data: u } = await supabase.auth.getUser();
    const { error } = await supabase.from("food_listings").insert({ ...r.data, owner_id: u.user!.id, vendor_name: vendor.slice(0, 100), area });
    if (error) { toast.error(errMsg(error)); return; }
    toast.success("Listing published");
    setF({ ...f, name: "", price: "", qty: "" });
    qc.invalidateQueries({ queryKey: ["listings"] });
  }
  return (
    <form onSubmit={add} className="grid gap-2 rounded-2xl border border-border bg-card p-4 sm:grid-cols-2 lg:grid-cols-6">
      <input className={`${fieldCls} lg:col-span-2`} placeholder="Product name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
      <select className={fieldCls} value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>{CATS.map((c) => <option key={c}>{c}</option>)}</select>
      <input className={fieldCls} type="number" step="0.01" placeholder="Price" value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} />
      <input className={fieldCls} type="number" placeholder="Quantity" value={f.qty} onChange={(e) => setF({ ...f, qty: e.target.value })} />
      <Button variant="cta">Publish</Button>
    </form>
  );
}
