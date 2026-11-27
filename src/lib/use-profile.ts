import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export const ACCOUNT_TYPES = { buyer: "Buyer", vendor: "Food vendor", partner: "Packaging partner" } as const;
export type AccountType = keyof typeof ACCOUNT_TYPES;
export const AREAS = ["Toronto", "Etobicoke", "Mississauga", "Brampton", "Scarborough", "Vaughan", "Markham", "Oakville"] as const;
export const ORDER_STEPS = ["Placed", "Accepted", "Preparing", "Ready", "Completed"];
export const money = (n: number) => "$" + Number(n).toFixed(2);

export function useProfile() {
  return useQuery({
    queryKey: ["profile"],
    queryFn: async () => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) return null;
      const { data, error } = await supabase.from("profiles").select("*").eq("id", u.user.id).maybeSingle();
      if (error) throw error;
      return { ...(data ?? { display_name: "", business: "", area: "Toronto", account_type: "buyer", onboarded: false, full_name: "", phone: "", bio: "", avatar_path: null, org_about: "", org_website: "", org_size: "", org_founded: "", a11y_text: "normal", a11y_contrast: false, a11y_motion: false }), id: u.user.id, email: u.user.email ?? "" };
    },
  });
}

export function errMsg(e: unknown) {
  if (e && typeof e === "object" && "message" in e) return String((e as { message: unknown }).message);
  return "Something went wrong";
}

// Short-lived private link to a profile photo.
export function useAvatarUrl(path?: string | null) {
  return useQuery({
    queryKey: ["avatar", path],
    enabled: !!path,
    staleTime: 50 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.storage.from("avatars").createSignedUrl(path!, 3600);
      if (error) throw error;
      return data.signedUrl;
    },
  }).data;
}
