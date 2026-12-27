import { useLayoutEffect, useRef, useState } from "react";
import { liveLayout } from "@/lib/session/live-layout";
import type { LiveLayout } from "@/lib/session/live-layout";

// How much of the map the header and the panel cover.
export function useLiveLayout(isOpen: boolean) {
  const screenRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const closedPartRef = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useState<LiveLayout | null>(null);

  // Before the browser paints: the map takes its first view with these measures.
  useLayoutEffect(() => {
    const screen = screenRef.current;
    const header = headerRef.current;
    const panel = panelRef.current;
    const closedPart = closedPartRef.current;
    if (!screen || !header || !panel || !closedPart) return;

    const measure = () => {
      const next = liveLayout({
        screenPx: screen.offsetHeight,
        headerPx: header.offsetTop + header.offsetHeight,
        // Under it, the panel keeps clear of the bar of the phone.
        closedPx: closedPart.offsetHeight + parseFloat(getComputedStyle(panel).paddingBottom),
        remPx: parseFloat(getComputedStyle(document.documentElement).fontSize),
        isOpen,
      });
      setLayout((previous) =>
        previous?.topPx === next.topPx &&
        previous.bottomPx === next.bottomPx &&
        previous.sidePx === next.sidePx &&
        previous.noticesRoomPx === next.noticesRoomPx &&
        previous.maxPanelPx === next.maxPanelPx &&
        previous.areButtonsHidden === next.areButtonsHidden
          ? previous
          : next,
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    for (const element of [screen, header, closedPart]) {
      observer.observe(element, { box: "border-box" });
    }
    return () => observer.disconnect();
  }, [isOpen]);

  return { screenRef, headerRef, panelRef, closedPartRef, layout };
}
