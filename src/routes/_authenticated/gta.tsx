import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { ExternalLink, MapPin, RefreshCw } from "lucide-react";
import { getGtaPlaces, GTA_CENTERS } from "@/lib/gta.functions";
import { Card, Empty, PageHead, Tag, fieldCls } from "@/components/fb/ui";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/gta")({
  head: () => ({ meta: [
    { title: "Live GTA restaurants & machinery — FoodBridge" },
    { name: "description", content: "Real restaurants and machinery suppliers around the GTA from live map data." },
    { property: "og:title", content: "Live GTA restaurants & machinery — FoodBridge" },
    { property: "og:description", content: "Real restaurants and machinery suppliers around the GTA." },
  ] }),
  component: Gta,
});

function Gta() {
  const [area, setArea] = useState("Toronto");
  const [kind, setKind] = useState<"restaurants" | "machinery">("restaurants");
  const [q, setQ] = useState("");
  const fetchPlaces = useServerFn(getGtaPlaces);
  const res = useQuery({ queryKey: ["gta", area, kind], queryFn: () => fetchPlaces({ data: { area, kind } }), staleTime: 5 * 60_000, retry: 1 });
  const list = (res.data?.places ?? []).filter((p) => !q || (p.name + " " + p.kind).toLowerCase().includes(q.toLowerCase()));

  return (
    <>
      <PageHead title="Live around the GTA" sub="Real places from OpenStreetMap, refreshed every few minutes."
        right={<Button variant="outline" size="icon" aria-label="Refresh" onClick={() => res.refetch()}><RefreshCw className={cn(res.isFetching && "animate-spin")} /></Button>} />
      <div className="mb-4 flex flex-wrap gap-2">
        {(["restaurants", "machinery"] as const).map((k) => (
          <Button key={k} variant={kind === k ? "default" : "outline"} onClick={() => setKind(k)}>{k === "restaurants" ? "Restaurants" : "Machinery & equipment"}</Button>
        ))}
      </div>
      <div className="mb-5 grid gap-2 sm:grid-cols-[200px_1fr]">
        <select className={fieldCls} value={area} onChange={(e) => setArea(e.target.value)} aria-label="Area">
          {Object.keys(GTA_CENTERS).map((a) => <option key={a}>{a}</option>)}
        </select>
        <input className={fieldCls} placeholder="Search by name or type" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {res.isLoading ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-32 rounded-2xl" />)}</div>
      ) : res.isError ? (
        <Empty>{res.error.message} <button className="font-bold text-primary" onClick={() => res.refetch()}>Retry</button></Empty>
      ) : !list.length ? (
        <Empty>No places found here. Try another area.</Empty>
      ) : (
        <>
          <p className="mb-3 text-xs text-muted-foreground">{list.length} places near {area} · updated {new Date(res.data!.fetchedAt).toLocaleTimeString()}</p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((p) => (
              <Card key={p.id}>
                <div className="flex items-start justify-between gap-2"><h3 className="min-w-0 font-bold">{p.name}</h3><Tag>{p.km} km</Tag></div>
                {p.kind && <p className="text-sm capitalize text-muted-foreground">{p.kind}</p>}
                {p.address && <p className="text-sm">{p.address}</p>}
                {p.hours && <p className="text-xs text-muted-foreground">Hours: {p.hours}</p>}
                <div className="mt-auto flex flex-wrap gap-3 pt-1 text-sm font-bold text-primary">
                  <a href={`https://www.openstreetmap.org/?mlat=${p.lat}&mlon=${p.lon}#map=18/${p.lat}/${p.lon}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:underline"><MapPin className="h-4 w-4" />Map</a>
                  {p.website && <a href={p.website} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:underline"><ExternalLink className="h-4 w-4" />Website</a>}
                  {p.phone && <a href={`tel:${p.phone}`} className="hover:underline">{p.phone}</a>}
                </div>
              </Card>
            ))}
          </div>
          <p className="mt-6 text-xs text-muted-foreground">Map data © OpenStreetMap contributors.</p>
        </>
      )}
    </>
  );
}
