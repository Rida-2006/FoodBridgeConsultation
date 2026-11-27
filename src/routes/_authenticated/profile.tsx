import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { Camera, Trash2, UserRound } from "lucide-react";
import type { Database } from "@/integrations/supabase/types";
import { supabase } from "@/integrations/supabase/client";
import { errMsg, useAvatarUrl, useProfile } from "@/lib/use-profile";
import { TEXT_SIZES } from "@/lib/use-a11y";
import { ProfileForm } from "@/components/fb/Onboarding";
import { Empty, PageHead, Tag, fieldCls } from "@/components/fb/ui";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/profile")({
  head: () => ({ meta: [
    { title: "Your profile — FoodBridge" },
    { name: "description", content: "Edit your FoodBridge profile, organization, accessibility settings and report issues." },
    { property: "og:title", content: "Your profile — FoodBridge" },
    { property: "og:description", content: "Edit your FoodBridge profile." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: Profile,
});

const Section = ({ title, sub, children }: { title: string; sub?: string; children: React.ReactNode }) => (
  <section className="rounded-3xl border border-border bg-card p-5">
    <h2 className="text-lg font-extrabold">{title}</h2>
    {sub && <p className="mb-4 text-sm text-muted-foreground">{sub}</p>}
    <div className={sub ? "" : "mt-4"}>{children}</div>
  </section>
);

function useSave() {
  const qc = useQueryClient();
  const { data: p } = useProfile();
  return async (patch: Database["public"]["Tables"]["profiles"]["Update"], msg = "Saved") => {
    const { error } = await supabase.from("profiles").update(patch).eq("id", p!.id);
    if (error) { toast.error(errMsg(error)); return false; }
    await qc.invalidateQueries({ queryKey: ["profile"] });
    toast.success(msg);
    return true;
  };
}

function Profile() {
  const { data: p, isLoading } = useProfile();
  if (isLoading || !p) return <PageHead title="Your profile" />;
  return (
    <>
      <PageHead title="Your profile" sub={p.email} />
      <div className="grid gap-4">
        <PhotoAndPersonal key={"pp" + p.id} />
        <Section title="Account"><ProfileForm key={p.id} /></Section>
        <Organization key={"o" + p.id} />
        <Accessibility />
        <ReportIssue />
      </div>
    </>
  );
}

const personal = z.object({
  full_name: z.string().trim().min(3, "Enter your full name").max(100),
  phone: z.string().trim().regex(/^(\+?[0-9 ()-]{10,20})?$/, "Enter a valid phone number"),
  bio: z.string().trim().max(500),
});

function PhotoAndPersonal() {
  const { data: p } = useProfile();
  const save = useSave();
  const url = useAvatarUrl(p?.avatar_path);
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [f, setF] = useState({ full_name: p?.full_name ?? "", phone: p?.phone ?? "", bio: p?.bio ?? "" });

  async function upload(file: File) {
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) { toast.error("Use a PNG, JPG or WebP image"); return; }
    if (file.size > 5 * 1024 * 1024) { toast.error("Image must be under 5 MB"); return; }
    setBusy(true);
    const path = `${p!.id}/${crypto.randomUUID()}.${file.type.split("/")[1]}`;
    const { error } = await supabase.storage.from("avatars").upload(path, file, { contentType: file.type });
    if (error) { setBusy(false); toast.error(errMsg(error)); return; }
    const old = p!.avatar_path;
    if (await save({ avatar_path: path }, "Photo updated") && old) await supabase.storage.from("avatars").remove([old]);
    setBusy(false);
  }
  async function removePhoto() {
    const old = p!.avatar_path;
    if (await save({ avatar_path: null }, "Photo removed") && old) await supabase.storage.from("avatars").remove([old]);
  }

  return (
    <Section title="About you" sub="Your photo is optional and only visible to you.">
      <div className="flex flex-wrap items-center gap-4">
        <div className="grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-full bg-secondary">
          {url ? <img src={url} alt="Your profile photo" className="h-full w-full object-cover" /> : <UserRound className="h-9 w-9 text-muted-foreground" />}
        </div>
        <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => { const fl = e.target.files?.[0]; if (fl) upload(fl); e.target.value = ""; }} />
        <Button type="button" variant="outline" disabled={busy} onClick={() => input.current?.click()}><Camera className="h-4 w-4" />{busy ? "Uploading…" : url ? "Change photo" : "Upload photo"}</Button>
        {p?.avatar_path && <Button type="button" variant="ghost" onClick={removePhoto}><Trash2 className="h-4 w-4" />Remove</Button>}
      </div>
      <form className="mt-4 grid gap-3 sm:grid-cols-2" onSubmit={async (e) => { e.preventDefault(); const r = personal.safeParse(f); if (!r.success) { toast.error(r.error.issues[0]?.message); return; } await save(r.data); }}>
        <label className="grid gap-1 text-sm font-bold">Full legal name<input className={fieldCls} value={f.full_name} onChange={(e) => setF({ ...f, full_name: e.target.value })} /></label>
        <label className="grid gap-1 text-sm font-bold">Phone<input className={fieldCls} type="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></label>
        <label className="grid gap-1 text-sm font-bold sm:col-span-2">Short bio<textarea className={cn(fieldCls, "h-24 py-2")} maxLength={500} value={f.bio} onChange={(e) => setF({ ...f, bio: e.target.value })} placeholder="A line or two about you" /></label>
        <Button variant="cta" className="justify-self-start">Save details</Button>
      </form>
    </Section>
  );
}

const SIZES = ["", "Just me", "2–10", "11–50", "51–200", "200+"];
const org = z.object({
  org_about: z.string().trim().max(1500),
  org_website: z.string().trim().max(200).refine((v) => !v || /^https?:\/\/\S+\.\S+/.test(v), "Website must start with http:// or https://"),
  org_size: z.enum(SIZES as [string, ...string[]]),
  org_founded: z.string().trim().regex(/^(\d{4})?$/, "Year founded should be 4 digits"),
});

function Organization() {
  const { data: p } = useProfile();
  const save = useSave();
  const [f, setF] = useState({ org_about: p?.org_about ?? "", org_website: p?.org_website ?? "", org_size: p?.org_size ?? "", org_founded: p?.org_founded ?? "" });
  return (
    <Section title="About your organization" sub="Tell buyers and partners about your business.">
      <form className="grid gap-3 sm:grid-cols-3" onSubmit={async (e) => { e.preventDefault(); const r = org.safeParse(f); if (!r.success) { toast.error(r.error.issues[0]?.message); return; } await save(r.data); }}>
        <label className="grid gap-1 text-sm font-bold">Website<input className={fieldCls} type="url" placeholder="https://" value={f.org_website} onChange={(e) => setF({ ...f, org_website: e.target.value })} /></label>
        <label className="grid gap-1 text-sm font-bold">Team size<select className={fieldCls} value={f.org_size} onChange={(e) => setF({ ...f, org_size: e.target.value })}>{SIZES.map((s) => <option key={s} value={s}>{s || "Choose…"}</option>)}</select></label>
        <label className="grid gap-1 text-sm font-bold">Year founded<input className={fieldCls} inputMode="numeric" maxLength={4} value={f.org_founded} onChange={(e) => setF({ ...f, org_founded: e.target.value })} /></label>
        <label className="grid gap-1 text-sm font-bold sm:col-span-3">About<textarea className={cn(fieldCls, "h-28 py-2")} maxLength={1500} value={f.org_about} onChange={(e) => setF({ ...f, org_about: e.target.value })} placeholder="What you make or offer, where you deliver, certifications…" /></label>
        <Button variant="cta" className="justify-self-start">Save organization</Button>
      </form>
    </Section>
  );
}

function Accessibility() {
  const { data: p } = useProfile();
  const save = useSave();
  return (
    <Section title="Accessibility" sub="These settings apply across FoodBridge on any device you sign in to.">
      <p className="mb-2 text-sm font-bold">Text size</p>
      <div className="mb-4 flex flex-wrap gap-2">
        {(Object.keys(TEXT_SIZES) as (keyof typeof TEXT_SIZES)[]).map((k) => (
          <button key={k} type="button" onClick={() => save({ a11y_text: k }, "Text size updated")}
            className={cn("rounded-full border px-4 py-2 text-sm font-bold transition", p?.a11y_text === k ? "border-primary bg-primary text-primary-foreground" : "border-border hover:bg-accent")}>{TEXT_SIZES[k]}</button>
        ))}
      </div>
      <label className="flex items-center justify-between gap-3 border-t border-border py-3"><span><b className="block text-sm">High contrast</b><small className="text-muted-foreground">Darker text and borders</small></span><Switch checked={!!p?.a11y_contrast} onCheckedChange={(v) => save({ a11y_contrast: v })} /></label>
      <label className="flex items-center justify-between gap-3 border-t border-border py-3"><span><b className="block text-sm">Reduce motion</b><small className="text-muted-foreground">Turn off animations</small></span><Switch checked={!!p?.a11y_motion} onCheckedChange={(v) => save({ a11y_motion: v })} /></label>
    </Section>
  );
}

const CATS = ["Bug or error", "Order problem", "Booking problem", "Account or sign-in", "Safety concern", "Other"];
const report = z.object({ category: z.enum(CATS as [string, ...string[]]), message: z.string().trim().min(5, "Describe the issue (at least 5 characters)").max(2000) });

function ReportIssue() {
  const qc = useQueryClient();
  const [f, setF] = useState({ category: CATS[0]!, message: "" });
  const mine = useQuery({
    queryKey: ["issue-reports"],
    queryFn: async () => { const { data, error } = await supabase.from("issue_reports").select("*").order("created_at", { ascending: false }).limit(10); if (error) throw error; return data; },
  });
  const send = useMutation({
    mutationFn: async () => {
      const r = report.safeParse(f);
      if (!r.success) throw new Error(r.error.issues[0]?.message);
      const { data: u } = await supabase.auth.getUser();
      const { error } = await supabase.from("issue_reports").insert({ ...r.data, user_id: u.user!.id, page: document.referrer.slice(0, 200) });
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Thanks — your report was sent"); setF({ ...f, message: "" }); qc.invalidateQueries({ queryKey: ["issue-reports"] }); },
    onError: (e) => toast.error(errMsg(e)),
  });
  return (
    <Section title="Report an issue" sub="Something not working? Let us know.">
      <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); send.mutate(); }}>
        <select className={cn(fieldCls, "sm:max-w-xs")} aria-label="Issue type" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>{CATS.map((c) => <option key={c}>{c}</option>)}</select>
        <textarea className={cn(fieldCls, "h-28 py-2")} maxLength={2000} aria-label="Describe the issue" placeholder="What happened, and what did you expect?" value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} />
        <Button variant="cta" disabled={send.isPending} className="justify-self-start">{send.isPending ? "Sending…" : "Send report"}</Button>
      </form>
      <h3 className="mt-5 mb-2 text-sm font-extrabold">Your reports</h3>
      {mine.data?.length ? (
        <div className="grid gap-2">{mine.data.map((r) => (
          <div key={r.id} className="rounded-2xl border border-border p-3 text-sm">
            <div className="flex items-center justify-between gap-2"><b>{r.category}</b><Tag>{r.status === "open" ? "Open" : r.status}</Tag></div>
            <p className="mt-1 break-words text-muted-foreground">{r.message}</p>
          </div>
        ))}</div>
      ) : <Empty>No reports yet.</Empty>}
    </Section>
  );
}
