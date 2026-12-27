import { useEffect, useRef, useState } from "react";
import { liveLayout } from "@/lib/session/live-layout";
import type { LiveLayout } from "@/lib/session/live-layout";

// How much of the map the header and the panel cover.
export function useLiveLayout(isOpen: boolean) {
  const screenRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const closedPartRef = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useState<LiveLayout | null>(null);

  useEffect(() => {
    const screen = screenRef.current;
    const header = headerRef.current;
    const panel = panelRef.current;
    const closedPart = closedPartRef.current;
    if (!screen || !header || !panel || !closedPart) return;

    const observer = new ResizeObserver(() => {
      const remPx = parseFloat(getComputedStyle(document.documentElement).fontSize);
      const next = liveLayout({
        screenPx: screen.offsetHeight,
        headerPx: header.offsetHeight,
        // Its padding is the notch and these 0.75rem.
        safeTopPx: parseFloat(getComputedStyle(header).paddingTop) - 0.75 * remPx,
        closedPx: closedPart.offsetHeight,
        panelPx: panel.offsetHeight,
        remPx,
        isOpen,
      });
      setLayout((previous) =>
        previous?.topPx === next.topPx &&
        previous.bottomPx === next.bottomPx &&
        previous.noticesRoomPx === next.noticesRoomPx &&
        previous.maxPanelPx === next.maxPanelPx &&
        previous.areButtonsHidden === next.areButtonsHidden
          ? previous
          : next,
      );
    });
    for (const element of [screen, header, panel, closedPart]) {
      observer.observe(element, { box: "border-box" });
    }
    return () => observer.disconnect();
  }, [isOpen]);

  return { screenRef, headerRef, panelRef, closedPartRef, layout };
}
