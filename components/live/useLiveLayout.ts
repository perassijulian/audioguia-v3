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

  // Before the browser paints: with the limits of the other state, the panel would show one height and
  // then jump to its own.
  useLayoutEffect(() => {
    const screen = screenRef.current;
    const header = headerRef.current;
    const panel = panelRef.current;
    const closedPart = closedPartRef.current;
    if (!screen || !header || !panel || !closedPart) return;

    const measure = () => {
      const next = liveLayout({
        screenPx: screen.offsetHeight,
        headerPx: header.offsetHeight,
        closedPx: closedPart.offsetHeight,
        panelPx: panel.offsetHeight,
        remPx: parseFloat(getComputedStyle(document.documentElement).fontSize),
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
    };
    measure();
    const observer = new ResizeObserver(measure);
    for (const element of [screen, header, panel, closedPart]) {
      observer.observe(element, { box: "border-box" });
    }
    return () => observer.disconnect();
  }, [isOpen]);

  return { screenRef, headerRef, panelRef, closedPartRef, layout };
}
