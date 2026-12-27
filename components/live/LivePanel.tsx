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
  /** What only shows when it is open. */
  children: ReactNode;
}

export function LivePanel({
  panelRef,
  closedPartRef,
  summary,
  controls,
  children,
}: LivePanelProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [draggedHeightPx, setDraggedHeightPx] = useState<number | null>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ startY: number; startHeightPx: number } | null>(null);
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

  const startDrag = ({ isPrimary, button, clientY }: PointerEvent) => {
    wasDraggedRef.current = false;
    if (!isPrimary || button !== 0) return;
    dragRef.current = { startY: clientY, startHeightPx: listRef.current?.offsetHeight ?? 0 };
  };

  const drag = (event: PointerEvent) => {
    if (dragRef.current === null || !event.isPrimary) return;
    // The mouse was released outside, before the drag began.
    if (event.buttons === 0) {
      dragRef.current = null;
      return;
    }
    const { startY, startHeightPx } = dragRef.current;
    const movedUpPx = startY - event.clientY;
    if (!wasDraggedRef.current) {
      if (Math.abs(movedUpPx) < DRAG_START_PX) return;
      wasDraggedRef.current = true;
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    setDraggedHeightPx(Math.max(0, startHeightPx + movedUpPx));
  };

  const endDrag = (event: PointerEvent, isCancelled: boolean) => {
    if (dragRef.current === null || !event.isPrimary) return;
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
      className="absolute inset-x-0 bottom-0 z-10 mx-auto flex max-h-[calc(100%-4.5rem-env(safe-area-inset-top))] w-full max-w-xl flex-col overflow-y-auto overscroll-contain rounded-t-base border-t border-line bg-background shadow-float"
      onFocus={() => {
        hasFocusRef.current = true;
      }}
      onBlur={() => {
        hasFocusRef.current = false;
      }}
    >
      <div
        ref={closedPartRef}
        className="shrink-0 px-4 pt-1.5 pb-[calc(env(safe-area-inset-bottom)+1rem)]"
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
              // The end of a drag is also a click. With the keyboard, `detail` is 0.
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
        className={`shrink overflow-y-auto overscroll-contain ${isDragging ? "" : "motion-safe:transition-[height,min-height] motion-safe:duration-300"}`}
        style={{
          height: draggedHeightPx ?? (isOpen ? "70svh" : 0),
          minHeight: isOpen && !isDragging ? "12rem" : 0,
        }}
      >
        <div className="flex flex-col gap-6 border-t border-line px-4 pt-4 pb-[calc(env(safe-area-inset-bottom)+1rem)]">
          {children}
        </div>
      </div>
    </section>
  );
}
