import logo from "@/assets/foodbridge-logo.png.asset.json";
import { cn } from "@/lib/utils";

export function Logo({ className }: { className?: string }) {
  return <img src={logo.url} alt="FoodBridge" className={cn("block h-11 w-auto select-none", className)} draggable={false} />;
}
