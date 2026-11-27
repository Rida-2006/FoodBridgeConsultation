import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { ACCOUNT_TYPES, AREAS, errMsg, useProfile, type AccountType } from "@/lib/use-profile";
import { Button } from "@/components/ui/button";
import { fieldCls } from "./ui";
import { cn } from "@/lib/utils";

const schema = z.object({
  display_name: z.string().trim().min(1, "Add your name").max(80),
  business: z.string().trim().max(100),
  area: z.enum(AREAS),
  account_type: z.enum(["buyer", "vendor", "partner"]),
});

export function ProfileForm({ onDone }: { onDone?: () => void }) {
  const { data: p } = useProfile();
  const qc = useQueryClient();
  const [f, setF] = useState({
    display_name: p?.display_name ?? "", business: p?.business ?? "",
    area: (p?.area ?? "Toronto") as (typeof AREAS)[number], account_type: (p?.account_type ?? "buyer") as AccountType,
  });
  const [busy, setBusy] = useState(false);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    const r = schema.safeParse(f);
    if (!r.success) { toast.error(r.error.issues[0]?.message); return; }
    setBusy(true);
    const { error } = await supabase.from("profiles").upsert({ id: p!.id, ...r.data, onboarded: true });
    setBusy(false);
    if (error) { toast.error(errMsg(error)); return; }
    await qc.invalidateQueries({ queryKey: ["profile"] });
    toast.success("Profile saved");
    onDone?.();
  }
  return (
    <form onSubmit={save} className="grid gap-4">
      <div className="grid grid-cols-3 gap-2">
        {(Object.keys(ACCOUNT_TYPES) as AccountType[]).map((k) => (
          <button type="button" key={k} onClick={() => setF({ ...f, account_type: k })}
            className={cn("rounded-2xl border p-3 text-sm font-bold transition", f.account_type === k ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:bg-accent")}>
            {ACCOUNT_TYPES[k]}
          </button>
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="grid gap-1 text-sm font-bold">Your name<input className={fieldCls} value={f.display_name} onChange={(e) => setF({ ...f, display_name: e.target.value })} /></label>
        <label className="grid gap-1 text-sm font-bold">Business name<input className={fieldCls} value={f.business} onChange={(e) => setF({ ...f, business: e.target.value })} /></label>
        <label className="grid gap-1 text-sm font-bold">Area<select className={fieldCls} value={f.area} onChange={(e) => setF({ ...f, area: e.target.value as (typeof AREAS)[number] })}>{AREAS.map((a) => <option key={a}>{a}</option>)}</select></label>
      </div>
      <Button variant="cta" disabled={busy} className="justify-self-start">Save profile</Button>
    </form>
  );
}

export function OnboardingCard() {
  return (
    <section className="mt-5 rounded-3xl border border-border bg-card p-5">
      <h2 className="mb-1 text-lg font-extrabold">Make your profile</h2>
      <p className="mb-4 text-sm text-muted-foreground">Tell us how you'll use FoodBridge.</p>
      <ProfileForm />
    </section>
  );
}
