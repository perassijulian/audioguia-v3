import { useEffect, useRef, useState } from "react";
import type { PointerEvent, ReactNode, RefObject } from "react";
import { MIN_OPEN_PART_REM } from "@/lib/session/live-layout";
import { isOpenAfterDrag } from "@/lib/session/panel-drag";

// Less than this is a tap with an unsteady finger.
const DRAG_START_PX = 8;

interface LivePanelProps {
  panelRef: RefObject<HTMLElement | null>;
  closedPartRef: RefObject<HTMLDivElement | null>;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  /** The same in both states, so nothing of it moves when the panel opens. */
  summary: ReactNode;
  controls: ReactNode;
  /** They position themselves: over the map, or here when they do not fit there. */
  notices: ReactNode;
  /** Compact too, so what comes and goes inside does not move the buttons. */
  isFullHeight: boolean;
  /** `null` until the screen is measured. */
  maxHeightPx: number | null;
  /** What only shows when it is open: over the list, what does not scroll with it. */
  openControls: ReactNode;
  children: ReactNode;
}

export function LivePanel({
  panelRef,
  closedPartRef,
  isOpen,
  onOpenChange,
  summary,
  controls,
  notices,
  isFullHeight,
  maxHeightPx,
  openControls,
  children,
}: LivePanelProps) {
  const [draggedHeightPx, setDraggedHeightPx] = useState<number | null>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const openPartRef = useRef<HTMLDivElement>(null);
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
    // The closed part cannot keep the focus.
    if (!nextIsOpen && openPartRef.current?.contains(document.activeElement)) {
      toggleRef.current?.focus({ preventScroll: true });
    }
    onOpenChange(nextIsOpen);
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
    dragRef.current = { pointerId, startY, startHeightPx: openPartRef.current?.offsetHeight ?? 0 };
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
      className={`z-10 mx-auto flex w-full max-w-xl flex-col overflow-y-auto overscroll-contain rounded-t-base bg-surface pb-[env(safe-area-inset-bottom)] shadow-float ${isFullHeight ? "h-full" : ""}`}
      style={{ maxHeight: maxHeightPx ?? undefined }}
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
        className="relative z-1 flex shrink-0 flex-wrap items-center gap-2 rounded-t-base bg-surface pt-3.5 pr-3.5 pb-2.5 pl-4"
      >
        <div
          className="relative flex min-h-14 min-w-0 flex-1 touch-none flex-col justify-center select-none"
          onPointerDown={startDrag}
          onPointerMove={drag}
          onPointerUp={(event) => endDrag(event, false)}
          onPointerCancel={(event) => endDrag(event, true)}
        >
          <button
            ref={toggleRef}
            type="button"
            // It lies over the title and the line under it, and reaches the handle: all of that opens
            // and closes the panel.
            className="absolute -top-2 -right-1 -bottom-1 -left-2.5 rounded-base"
            onClick={({ detail }) => {
              // The end of a drag is also a click, with at least 1 in `detail`. The keyboard gives 0.
              if (wasDraggedRef.current && detail !== 0) return;
              changeTo(!isOpen);
            }}
          >
            <span className="sr-only">{isOpen ? "Ocultar los puntos" : "Ver los puntos"}</span>
          </button>
          {summary}
        </div>
        {/* In the middle of the panel, and not of the button, which leaves room for the controls. */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-1.5 mx-auto h-1 w-10 rounded-full bg-line"
        />
        {controls}
      </div>

      {/* With little height it does not shrink below its minimum, and the whole panel scrolls. */}
      <div
        ref={openPartRef}
        inert={!isOpen}
        className={`relative z-1 flex shrink flex-col overflow-hidden bg-surface ${isDragging ? "" : "motion-safe:transition-[height,min-height] motion-safe:duration-300"}`}
        style={{
          height: draggedHeightPx ?? (isOpen ? "70svh" : 0),
          minHeight: isOpen && !isDragging ? `${MIN_OPEN_PART_REM}rem` : 0,
        }}
      >
        {openControls}
        {/* At its end the finger goes on with the panel, or the last point would stay under the edge. */}
        <div
          id="puntos-del-panel"
          className="relative min-h-0 grow overflow-y-auto border-t border-line/40"
        >
          {children}
        </div>
      </div>

      {/* After the list: closed, it has no height and they are right below the buttons. */}
      {notices}
    </section>
  );
}
