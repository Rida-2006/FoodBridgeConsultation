import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { z } from "zod";
import { toast } from "sonner";
import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Logo } from "@/components/fb/Logo";
import { LivePill } from "@/components/fb/LivePill";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Sign in — FoodBridge" },
      { name: "description", content: "Sign in or create your FoodBridge account." },
      { property: "og:title", content: "Sign in — FoodBridge" },
      { property: "og:description", content: "Sign in or create your FoodBridge account." },
    ],
  }),
  component: AuthPage,
});

const schema = z.object({
  email: z.string().trim().email("Enter a valid email").max(255),
  password: z.string().min(8, "Use at least 8 characters").max(72),
});
const idSchema = z.object({
  full_name: z.string().trim().min(3, "Enter your full legal name").max(100).regex(/^[\p{L}][\p{L} .'-]+ [\p{L} .'-]+$/u, "Enter your first and last name"),
  phone: z.string().trim().regex(/^\+?[0-9 ()-]{10,20}$/, "Enter a valid phone number"),
});

const GoogleG = () => (
  <svg aria-hidden="true" viewBox="0 0 24 24" style={{ width: 18, height: 18 }}><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>
);

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"in" | "up" | "forgot">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState("");

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { if (data.session) navigate({ to: "/dashboard", replace: true }); });
    const { data } = supabase.auth.onAuthStateChange((e, s) => { if (e === "SIGNED_IN" && s) navigate({ to: "/dashboard", replace: true }); });
    return () => data.subscription.unsubscribe();
  }, [navigate]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === "forgot") {
        const r = z.string().trim().email().safeParse(email);
        if (!r.success) throw new Error("Enter a valid email");
        const { error } = await supabase.auth.resetPasswordForEmail(r.data, { redirectTo: `${window.location.origin}/reset-password` });
        if (error) throw error;
        setSent("If that email has an account, a reset link is on its way.");
        return;
      }
      const r = schema.safeParse({ email, password });
      if (!r.success) throw new Error(r.error.issues[0]?.message);
      if (mode === "up") {
        const id = idSchema.safeParse({ full_name: fullName, phone });
        if (!id.success) throw new Error(id.error.issues[0]?.message);
        const { data, error } = await supabase.auth.signUp({ ...r.data, options: { emailRedirectTo: window.location.origin, data: id.data } });
        if (error) throw error;
        if (data.user && data.session) {
          await supabase.from("profiles").upsert({ id: data.user.id, ...id.data, display_name: id.data.full_name.split(" ")[0] ?? "" });
        } else setSent("Account created. Sign in to continue.");
      } else {
        const { error } = await supabase.auth.signInWithPassword(r.data);
        if (error) throw error;
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Sign-in failed");
    } finally {
      setBusy(false);
    }
  }

  async function social(p: "google" | "lovable") {
    const res = await lovable.auth.signInWithOAuth(p, { redirect_uri: window.location.origin });
    if (res.error) toast.error(res.error.message ?? "Sign-in failed");
  }

  return (
    <div className="grid min-h-screen place-items-center px-4 py-10">
      <div className="page-enter w-full max-w-md">
        <div className="flex flex-col items-center gap-3">
          <Link to="/"><Logo className="h-20" /></Link>
          <LivePill />
        </div>
        <div className="mt-6 rounded-3xl border border-border bg-card p-6 shadow-soft">
          <h1 className="text-2xl font-extrabold">
            {mode === "in" ? "Welcome back" : mode === "up" ? "Create your account" : "Reset password"}
          </h1>
          {sent ? (
            <p className="mt-4 rounded-xl bg-secondary p-4 text-sm">{sent}</p>
          ) : (
            <form onSubmit={submit} className="mt-5 grid gap-4">
              {mode === "up" && (
                <>
                  <div className="grid gap-1.5">
                    <Label htmlFor="fullname">Full legal name</Label>
                    <Input id="fullname" autoComplete="name" required value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="As on your ID" />
                  </div>
                  <div className="grid gap-1.5">
                    <Label htmlFor="phone">Phone number</Label>
                    <Input id="phone" type="tel" autoComplete="tel" required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="416 555 0123" />
                  </div>
                </>
              )}
              <div className="grid gap-1.5">
                <Label htmlFor="email">Email</Label>
                <Input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@business.ca" />
              </div>
              {mode !== "forgot" && (
                <div className="grid gap-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="pw">Password</Label>
                    {mode === "in" && <button type="button" onClick={() => setMode("forgot")} className="text-xs font-bold text-primary hover:underline">Forgot?</button>}
                  </div>
                  <Input id="pw" type="password" autoComplete={mode === "up" ? "new-password" : "current-password"} required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} />
                </div>
              )}
              <Button type="submit" variant="cta" size="lg" disabled={busy}>
                {busy ? "Please wait…" : mode === "in" ? "Sign in" : mode === "up" ? "Create account" : "Send reset link"}
              </Button>
            </form>
          )}
          {mode !== "forgot" && !sent && (
            <>
              <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground"><span className="h-px flex-1 bg-border" />or<span className="h-px flex-1 bg-border" /></div>
              <div className="grid gap-2">
                <Button type="button" variant="google" size="lg" onClick={() => social("google")}><GoogleG />Continue with Google</Button>
                <Button type="button" variant="outline" size="lg" onClick={() => social("lovable")}><LovableMark style={{ width: 18, height: 18 }} />Continue with Lovable</Button>
              </div>
            </>
          )}
          <p className="mt-5 text-center text-sm text-muted-foreground">
            {mode === "in" ? "New to FoodBridge? " : "Already have an account? "}
            <button type="button" className="font-bold text-primary hover:underline" onClick={() => { setSent(""); setMode(mode === "in" ? "up" : "in"); }}>
              {mode === "in" ? "Create an account" : "Sign in"}
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}
