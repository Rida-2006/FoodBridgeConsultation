import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { errMsg, money, ORDER_STEPS, useProfile } from "@/lib/use-profile";
import { Empty, PageHead } from "@/components/fb/ui";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/orders")({
  head: () => ({ meta: [
    { title: "Orders — FoodBridge" },
    { name: "description", content: "Track your FoodBridge orders from placed to completed." },
    { property: "og:title", content: "Orders — FoodBridge" },
    { property: "og:description", content: "Track your FoodBridge orders." },
  ] }),
  component: Orders,
});

function Orders() {
  const { data: p } = useProfile();
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["orders"],
    queryFn: async () => {
      const { data, error } = await supabase.from("orders").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
  const adv = useMutation({
    mutationFn: async (id: string) => { const { error } = await supabase.rpc("advance_order", { _order: id }); if (error) throw error; },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["orders"] }),
    onError: (e) => toast.error(errMsg(e)),
  });
  const bought = (q.data ?? []).filter((o) => o.buyer_id === p?.id);
  const sold = (q.data ?? []).filter((o) => o.vendor_id === p?.id);

  const Row = ({ o, vendor }: { o: NonNullable<typeof q.data>[number]; vendor?: boolean }) => (
    <div className="rounded-2xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="min-w-0 font-bold">#{o.order_no} · {o.qty} × {o.item_name}</span>
        <b>{money(Number(o.total))}</b>
      </div>
      <div className="mt-3 grid grid-cols-5 gap-1">
        {ORDER_STEPS.map((s, i) => (
          <div key={s} className="min-w-0">
            <div className={cn("h-1.5 rounded-full transition-colors duration-500", i <= o.step ? "bg-leaf" : "bg-muted")} />
            <span className={cn("mt-1 block truncate text-[11px]", i === o.step ? "font-bold" : "text-muted-foreground")}>{s}</span>
          </div>
        ))}
      </div>
      {vendor && o.step < 4 && <Button size="sm" className="mt-3" disabled={adv.isPending} onClick={() => adv.mutate(o.id)}>Mark {ORDER_STEPS[o.step + 1]?.toLowerCase()}</Button>}
    </div>
  );

  return (
    <>
      <PageHead title="Orders" />
      {p?.account_type === "vendor" && (
        <>
          <h2 className="mb-3 text-xl font-extrabold">Incoming orders</h2>
          <div className="mb-8 grid gap-2">{sold.length ? sold.map((o) => <Row key={o.id} o={o} vendor />) : <Empty>No incoming orders yet.</Empty>}</div>
        </>
      )}
      <h2 className="mb-3 text-xl font-extrabold">Your orders</h2>
      <div className="grid gap-2">{bought.length ? bought.map((o) => <Row key={o.id} o={o} />) : <Empty>You haven't ordered anything yet.</Empty>}</div>
    </>
  );
}
