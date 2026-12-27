import { useEffect, useRef, useState } from "react";

// What the guide of OpenStreetMap asks for before they can be folded:
// https://osmfoundation.org/wiki/Licence/Attribution_Guidelines
const SHOWN_MS = 5000;

const CREDITS = [
  { href: "https://openmaptiles.org/", name: "© OpenMapTiles" },
  { href: "https://www.openstreetmap.org/copyright", name: "© OpenStreetMap" },
];

// Whole when the map comes into sight, and then an "i" that opens them again. The licenses ask for both.
export function MapCredits() {
  const boxRef = useRef<HTMLDivElement>(null);
  const [isOpen, setIsOpen] = useState(true);
  const [wasTapped, setWasTapped] = useState(false);

  useEffect(() => {
    const box = boxRef.current;
    if (!box || wasTapped || !isOpen) return;

    let timer: number | undefined;
    const fold = () => {
      // The focus would go away with the link.
      if (box.contains(document.activeElement)) timer = window.setTimeout(fold, SHOWN_MS);
      else setIsOpen(false);
    };
    const observer = new IntersectionObserver(([{ isIntersecting }]) => {
      window.clearTimeout(timer);
      if (isIntersecting) timer = window.setTimeout(fold, SHOWN_MS);
    });
    observer.observe(box);
    return () => {
      observer.disconnect();
      window.clearTimeout(timer);
    };
  }, [isOpen, wasTapped]);

  return (
    <div
      ref={boxRef}
      data-map-credits
      // The button goes first for the keyboard, and at the edge for the eyes.
      className="absolute right-[env(safe-area-inset-right)] bottom-(--map-bottom) z-1000 flex flex-row-reverse items-end rounded-tl-base bg-surface text-xs leading-6"
    >
      <button
        type="button"
        aria-label="Créditos del mapa"
        aria-expanded={isOpen}
        // As high as the strip that the panel leaves free at its highest.
        className="flex h-6 w-11 shrink-0 items-center justify-center"
        onClick={() => {
          setWasTapped(true);
          setIsOpen(!isOpen);
        }}
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="size-4.5 fill-none stroke-current"
          strokeWidth={2}
          strokeLinecap="round"
        >
          <circle cx="12" cy="12" r="10" />
          <path d="M12 11v6M12 7.2v.1" />
        </svg>
      </button>
      {isOpen && (
        <p className="pl-2">
          {CREDITS.map(({ href, name }) => (
            <a key={href} href={href} target="_blank" rel="noopener" className="mr-1.5 underline">
              {name}
            </a>
          ))}
        </p>
      )}
    </div>
  );
}
