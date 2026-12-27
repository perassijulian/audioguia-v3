import { useEffect, useRef, useState } from "react";
import { liveLayout } from "@/lib/session/live-layout";
import type { LiveLayout } from "@/lib/session/live-layout";

// How much of the map the header and the closed panel cover. Open, the panel does not count: the map
// would jump each time.
export function useLiveLayout() {
  const screenRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const closedPartRef = useRef<HTMLDivElement>(null);
  const noticesRef = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useState<LiveLayout | null>(null);

  useEffect(() => {
    const screen = screenRef.current;
    const header = headerRef.current;
    const panel = panelRef.current;
    const closedPart = closedPartRef.current;
    const notices = noticesRef.current;
    if (!screen || !header || !panel || !closedPart || !notices) return;

    const observer = new ResizeObserver(() => {
      const next = liveLayout({
        screenPx: screen.offsetHeight,
        headerPx: header.offsetHeight,
        closedPx: closedPart.offsetHeight,
        noticesPx: notices.offsetHeight,
        panelPx: panel.offsetHeight,
      });
      setLayout((previous) =>
        previous?.topPx === next.topPx &&
        previous.bottomPx === next.bottomPx &&
        previous.noticesRoomPx === next.noticesRoomPx
          ? previous
          : next,
      );
    });
    for (const element of [screen, header, panel, closedPart, notices]) {
      observer.observe(element, { box: "border-box" });
    }
    return () => observer.disconnect();
  }, []);

  return { screenRef, headerRef, panelRef, closedPartRef, noticesRef, layout };
}
