import { useEffect, useRef, useState } from "react";
import type { MapInsets } from "@/components/map/MapCanvas";

// How much of the map the header and the closed panel cover. Open, the panel does not count: the map
// would jump each time.
export function useMapInsets() {
  const headerRef = useRef<HTMLElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const closedPartRef = useRef<HTMLDivElement>(null);
  const [insets, setInsets] = useState<MapInsets | null>(null);

  useEffect(() => {
    const header = headerRef.current;
    const panel = panelRef.current;
    const closedPart = closedPartRef.current;
    if (header === null || panel === null || closedPart === null) return;

    const observer = new ResizeObserver(() => {
      const topPx = header.offsetHeight;
      // With a very large text the closed part does not fit, and the panel scrolls.
      const bottomPx = Math.min(closedPart.offsetHeight, panel.offsetHeight);
      setInsets((previous) =>
        previous?.topPx === topPx && previous.bottomPx === bottomPx
          ? previous
          : { topPx, bottomPx },
      );
    });
    for (const element of [header, panel, closedPart]) {
      observer.observe(element, { box: "border-box" });
    }
    return () => observer.disconnect();
  }, []);

  return { headerRef, panelRef, closedPartRef, insets };
}
