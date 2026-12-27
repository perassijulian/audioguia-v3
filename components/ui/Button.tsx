import Link from "next/link";
import type { ComponentProps } from "react";

const LABELED =
  "inline-flex min-h-14 items-center justify-center gap-2 rounded-base border px-4 text-center text-lg font-semibold";
// Not with opacity: a disabled text also has to be read under the sun.
const DISABLED = "disabled:border-line disabled:bg-background disabled:text-muted";

const ROUND = "inline-flex shrink-0 items-center justify-center rounded-full border";

const CLASS_BY_VARIANT = {
  primary: `${LABELED} border-beacon bg-beacon text-surface ${DISABLED}`,
  secondary: `${LABELED} border-channel bg-surface text-foreground aria-pressed:bg-channel aria-pressed:text-surface ${DISABLED}`,
  round: `${ROUND} size-12 border-channel bg-surface text-channel ${DISABLED}`,
  roundPrimary: `${ROUND} size-14 border-beacon bg-beacon text-surface ${DISABLED}`,
} as const;

// The round ones only have an icon, so they need a name.
type Look =
  | { variant: "primary" | "secondary" }
  | { variant: "round" | "roundPrimary"; "aria-label": string };

// `className` is for the place on the screen: width, position, margin or shadow.
export function Button({ variant, className = "", ...props }: ComponentProps<"button"> & Look) {
  return <button type="button" className={`${CLASS_BY_VARIANT[variant]} ${className}`} {...props} />;
}

type ButtonLinkProps = ComponentProps<typeof Link> & Look;

export function ButtonLink({ variant, className = "", ...props }: ButtonLinkProps) {
  return <Link className={`${CLASS_BY_VARIANT[variant]} ${className}`} {...props} />;
}
