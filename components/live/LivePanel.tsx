import { useEffect, useRef, useState } from "react";
import type { PointerEvent, ReactNode, RefObject } from "react";
import { isOpenAfterDrag } from "@/lib/session/panel-drag";

// Less than this is a tap with an unsteady finger.
const DRAG_START_PX = 8;

interface LivePanelProps {
  panelRef: RefObject<HTMLElement | null>;
  closedPartRef: RefObject<HTMLDivElement | null>;
  summary: ReactNode;
  controls: ReactNode;
  /** They position themselves: over the map, or here when they do not fit there. */
  notices: ReactNode;
  /** Closed too, so what comes and goes inside does not move the buttons. */
  isFullHeight: boolean;
  /** What only shows when it is open. */
  children: ReactNode;
}

export function LivePanel({
  panelRef,
  closedPartRef,
  summary,
  controls,
  notices,
  isFullHeight,
  children,
}: LivePanelProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [draggedHeightPx, setDraggedHeightPx] = useState<number | null>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ pointerId: number; startY: number; startHeightPx: number } | null>(null);
  const wasDraggedRef = useRef(false);
  const hasFocusRef = useRef(false);

  // Some buttons go away with the tap or when the audio ends, and the focus would go with them.
  // React fires no blur for what it removes.
  useEffect(() => {
    if (hasFocusRef.current && document.activeElement === document.body) {
      toggleRef.current?.focus({ preventScroll: true });
    }
  });

  const changeTo = (nextIsOpen: boolean) => {
    // A closed list cannot keep the focus.
    if (!nextIsOpen && listRef.current?.contains(document.activeElement)) {
      toggleRef.current?.focus({ preventScroll: true });
    }
    setIsOpen(nextIsOpen);
  };

  const startDrag = (event: PointerEvent) => {
    // A second finger changes nothing of the drag of the first one.
    if (!event.isPrimary || event.button !== 0) return;
    const { pointerId, clientY: startY, currentTarget, target } = event;
    // From the beginning: the first move of a quick mouse already falls outside. The click that comes
    // next goes to whoever has the pointer, so a tap on the button has to stay in the button.
    const toggle = toggleRef.current;
    const isOnToggle = target instanceof Node && toggle?.contains(target);
    (isOnToggle ? toggle : currentTarget)?.setPointerCapture(pointerId);
    dragRef.current = { pointerId, startY, startHeightPx: listRef.current?.offsetHeight ?? 0 };
    wasDraggedRef.current = false;
    setDraggedHeightPx(null);
  };

  const drag = (event: PointerEvent) => {
    if (dragRef.current?.pointerId !== event.pointerId) return;
    const { startY, startHeightPx } = dragRef.current;
    const movedUpPx = startY - event.clientY;
    if (!wasDraggedRef.current) {
      if (Math.abs(movedUpPx) < DRAG_START_PX) return;
      wasDraggedRef.current = true;
    }
    setDraggedHeightPx(Math.max(0, startHeightPx + movedUpPx));
  };

  const endDrag = (event: PointerEvent, isCancelled: boolean) => {
    if (dragRef.current?.pointerId !== event.pointerId) return;
    const movedUpPx = isCancelled ? 0 : dragRef.current.startY - event.clientY;
    dragRef.current = null;
    if (!wasDraggedRef.current) return;
    setDraggedHeightPx(null);
    changeTo(isOpenAfterDrag(isOpen, movedUpPx));
  };

  const isDragging = draggedHeightPx !== null;

  return (
    <section
      ref={panelRef}
      aria-label="Reproductor y puntos"
      // Not positioned: the notices are placed over the map from here, and its scroll would cut them.
      className={`z-10 mx-auto flex max-h-[calc(100%-4.5rem-env(safe-area-inset-top))] w-full max-w-xl flex-col overflow-y-auto overscroll-contain rounded-t-base bg-background shadow-float ${isFullHeight ? "h-full" : ""}`}
      onFocus={() => {
        hasFocusRef.current = true;
      }}
      onBlur={() => {
        hasFocusRef.current = false;
      }}
    >
      <div
        ref={closedPartRef}
        // Over the notices of the map, like the list: they are painted from inside this panel.
        className="relative z-1 shrink-0 rounded-t-base border-t border-line bg-background px-4 pt-1.5 pb-[calc(env(safe-area-inset-bottom)+1rem)]"
      >
        <div
          className="touch-none pb-2 select-none"
          onPointerDown={startDrag}
          onPointerMove={drag}
          onPointerUp={(event) => endDrag(event, false)}
          onPointerCancel={(event) => endDrag(event, true)}
        >
          <button
            ref={toggleRef}
            type="button"
            className="flex min-h-12 w-full flex-col items-center justify-center gap-1.5 font-semibold"
            onClick={({ detail }) => {
              // The end of a drag is also a click, with at least 1 in `detail`. The keyboard gives 0.
              if (wasDraggedRef.current && detail !== 0) return;
              changeTo(!isOpen);
            }}
          >
            <span aria-hidden="true" className="h-1 w-10 rounded-full bg-line" />
            {isOpen ? "Ocultar los puntos" : "Ver los puntos"}
          </button>
          {summary}
        </div>
        {controls}
      </div>

      {/* With little height it does not shrink below its minimum, and the whole panel scrolls. */}
      <div
        id="puntos-del-panel"
        ref={listRef}
        inert={!isOpen}
        className={`relative z-1 shrink overflow-y-auto bg-background overscroll-contain ${isDragging ? "" : "motion-safe:transition-[height,min-height] motion-safe:duration-300"}`}
        style={{
          height: draggedHeightPx ?? (isOpen ? "70svh" : 0),
          minHeight: isOpen && !isDragging ? "12rem" : 0,
        }}
      >
        <div className="flex flex-col gap-6 border-t border-line px-4 pt-4 pb-[calc(env(safe-area-inset-bottom)+1rem)]">
          {children}
        </div>
      </div>

      {/* After the list: closed, it has no height and they are right below the buttons. */}
      {notices}
    </section>
  );
}
