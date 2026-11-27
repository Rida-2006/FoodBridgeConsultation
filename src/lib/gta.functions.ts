import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const GTA_CENTERS: Record<string, [number, number]> = {
  Toronto: [43.6532, -79.3832], Etobicoke: [43.6205, -79.5132], Mississauga: [43.589, -79.6441],
  Brampton: [43.7315, -79.7624], Scarborough: [43.7764, -79.2318], Vaughan: [43.8361, -79.4983],
  Markham: [43.8561, -79.337], Oakville: [43.4675, -79.6877],
};

export type Place = { id: string; name: string; kind: string; address: string; hours: string; phone: string; website: string; lat: number; lon: number; km: number };

const cache = new Map<string, { at: number; data: Place[] }>();

export const getGtaPlaces = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ area: z.enum(Object.keys(GTA_CENTERS) as [string, ...string[]]), kind: z.enum(["restaurants", "machinery"]) }).parse(d))
  .handler(async ({ data }) => {
    const key = `${data.area}:${data.kind}`;
    const hit = cache.get(key);
    if (hit && Date.now() - hit.at < 10 * 60_000) return { places: hit.data, fetchedAt: hit.at };
    const [lat, lon] = GTA_CENTERS[data.area]!;
    const sel = data.kind === "restaurants"
      ? `nwr["amenity"~"^(restaurant|fast_food|cafe|food_court)$"]["name"](around:2500,${lat},${lon});`
      : `(nwr["shop"~"^(trade|tool_hire|machinery|hardware|agrarian|catering_equipment)$"]["name"](around:8000,${lat},${lon});nwr["craft"~"^(metal_construction|hvac|electrician|caterer)$"]["name"](around:8000,${lat},${lon}););`;
    const q = `[out:json][timeout:25];${sel}out center 80;`;
    let json: { elements?: any[] } | null = null;
    for (const host of ["https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter"]) {
      try {
        const r = await fetch(host, { method: "POST", body: "data=" + encodeURIComponent(q), headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": "FoodBridge/1.0 (GTA food marketplace)", Accept: "application/json" } });
        if (r.ok) { json = await r.json(); break; }
        console.error("Overpass", host, r.status);
      } catch (e) { console.error("Overpass", host, e); }
    }
    if (!json) throw new Error("Live map data is busy right now. Try again in a minute.");
    const rad = (x: number) => (x * Math.PI) / 180;
    const places: Place[] = (json.elements ?? []).map((e) => {
      const t = e.tags ?? {};
      const la = e.lat ?? e.center?.lat, lo = e.lon ?? e.center?.lon;
      const d = 6371 * 2 * Math.asin(Math.sqrt(Math.sin(rad(la - lat) / 2) ** 2 + Math.cos(rad(lat)) * Math.cos(rad(la)) * Math.sin(rad(lo - lon) / 2) ** 2));
      return {
        id: `${e.type}/${e.id}`, name: String(t.name),
        kind: String(t.cuisine ? t.cuisine.replace(/;/g, ", ").replace(/_/g, " ") : (t.amenity || t.shop || t.craft || "").replace(/_/g, " ")),
        address: [t["addr:housenumber"], t["addr:street"], t["addr:city"]].filter(Boolean).join(" "),
        hours: String(t.opening_hours ?? ""), phone: String(t.phone ?? t["contact:phone"] ?? ""),
        website: /^https?:\/\//.test(t.website ?? "") ? t.website : "", lat: la, lon: lo, km: Math.round(d * 10) / 10,
      };
    }).filter((p) => p.lat && p.lon).sort((a, b) => a.km - b.km).slice(0, 60);
    const at = Date.now();
    cache.set(key, { at, data: places });
    return { places, fetchedAt: at };
  });
