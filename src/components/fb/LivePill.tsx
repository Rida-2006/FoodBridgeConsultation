import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";

// Shows how many people have signed in to FoodBridge (refreshes every 30s).
export function LivePill({ className }: { className?: string }) {
  const q = useQuery({
    queryKey: ["member-count"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("member_count");
      if (error) throw error;
      return Number(data ?? 0);
    },
    refetchInterval: 30_000,
  });
  const n = q.data;
  return (
    <span className={cn("inline-flex shrink-0 items-center gap-2 rounded-full bg-primary px-3.5 py-1.5 text-sm font-bold text-primary-foreground", className)} aria-live="polite">
      <i className={cn("h-2.5 w-2.5 rounded-full", n !== undefined ? "bg-live live-dot" : "bg-band-muted")} />
      {n !== undefined ? `${n.toLocaleString()} ${n === 1 ? "sign-in" : "sign-ins"}` : "Loading…"}
    </span>
  );
}
