import { useEffect } from "react";
import { useProfile } from "./use-profile";

export const TEXT_SIZES = { normal: "Normal", large: "Large", xlarge: "Extra large" } as const;

// Applies the signed-in person's accessibility settings to the whole page.
export function useApplyA11y() {
  const { data: p } = useProfile();
  useEffect(() => {
    const c = document.documentElement.classList;
    c.toggle("a11y-large", p?.a11y_text === "large");
    c.toggle("a11y-xlarge", p?.a11y_text === "xlarge");
    c.toggle("a11y-contrast", !!p?.a11y_contrast);
    c.toggle("a11y-motion", !!p?.a11y_motion);
  }, [p?.a11y_text, p?.a11y_contrast, p?.a11y_motion]);
}
