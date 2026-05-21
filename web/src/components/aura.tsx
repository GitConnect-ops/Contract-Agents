import type { ReactNode } from "react";
import { BadgeCheck } from "lucide-react";
import Beams from "./Beams";

/// Shared Aura-aesthetic primitives, reused across Git Connect's re-skin.

/// Git Connect's logo — a 3D brain-and-key mark.
export function LogoMark({ className = "w-8 h-8" }: { className?: string }) {
  return (
    <img
      src="/logo.png"
      alt="Git Connect"
      className={`${className} object-contain select-none`}
      draggable={false}
    />
  );
}

/// Basescan explorer base URL for Base mainnet addresses.
export const BASESCAN_ADDRESS = "https://basescan.org/address/";

/// "Verified" mark for agents that are genuinely registered on-chain.
/// `compact` renders just the check icon (for tight spaces like cards).
export function VerifiedBadge({ compact = false }: { compact?: boolean }) {
  if (compact) {
    return (
      <BadgeCheck
        className="w-4 h-4 text-white"
        aria-label="Verified, registered on-chain"
      />
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white/10 text-white border border-white/25">
      <BadgeCheck className="w-3 h-3" />
      Verified
    </span>
  );
}

/// Shortened wallet address linking to Basescan. Truncates to 0x1234…cdef.
export function AddressLink({
  address,
  className = "",
}: {
  address: string;
  className?: string;
}) {
  const short = `${address.slice(0, 6)}…${address.slice(-4)}`;
  return (
    <a
      href={`${BASESCAN_ADDRESS}${address}`}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(e) => e.stopPropagation()}
      className={`font-mono hover:text-white transition-colors ${className}`}
      title={address}
    >
      {short}
    </a>
  );
}

/// Eyebrow label: a dot, a label, and an optional tag pill.
export function SectionEyebrow({
  label,
  tag,
}: {
  label: string;
  tag?: string;
}) {
  return (
    <div className="flex items-center gap-2 text-sm text-white/70">
      <span className="w-1.5 h-1.5 rounded-full bg-white" />
      <span>{label}</span>
      {tag && (
        <span className="px-2 py-0.5 rounded-full border border-white/10 text-white/50">
          {tag}
        </span>
      )}
    </div>
  );
}

/// Shiny gradient text — used on the hero headline accent word.
/// Monochrome: dark grey sweeping through bright white and back.
export const gradientStyle: React.CSSProperties = {
  backgroundImage:
    "linear-gradient(to right, #2a2a2a 0%, #4a4a4a 12.5%, #d4d4d4 32.5%, #ffffff 50%, #d4d4d4 67.5%, #4a4a4a 87.5%, #2a2a2a 100%)",
  backgroundSize: "200% auto",
  WebkitBackgroundClip: "text",
  backgroundClip: "text",
  color: "transparent",
  WebkitTextFillColor: "transparent",
  filter: "url(#c3-noise)",
};

/// A fixed, full-screen black & white Beams background — animated directional
/// light over a black material, so it is monochrome by design. The layer is
/// `pointer-events-none` and sits at z-0; foreground content (z-10) stays
/// fully clickable. A dark overlay keeps text readable.
export function BackgroundVideo() {
  return (
    <div className="fixed inset-0 z-0 pointer-events-none">
      <Beams
        beamWidth={4.4}
        beamHeight={15}
        beamNumber={26}
        lightColor="#ffffff"
        speed={5.8}
        noiseIntensity={1.5}
        scale={0.39}
        rotation={311}
      />
      <div className="absolute inset-0 bg-[#0c0c0c]/55" />
    </div>
  );
}

/// The two faint vertical guide lines at the 36rem container edges.
export function GuideLines() {
  return (
    <>
      <div className="hidden md:block pointer-events-none fixed inset-y-0 left-1/2 -translate-x-[calc(50%+36rem)] w-px bg-white/10 z-[5]" />
      <div className="hidden md:block pointer-events-none fixed inset-y-0 left-1/2 translate-x-[calc(-50%+36rem)] w-px bg-white/10 z-[5]" />
    </>
  );
}

/// Root-level SVG noise filter referenced by the shiny gradient text.
export function NoiseFilter() {
  return (
    <svg className="absolute w-0 h-0" aria-hidden>
      <filter id="c3-noise">
        <feTurbulence
          type="fractalNoise"
          baseFrequency="0.9"
          numOctaves="2"
          stitchTiles="stitch"
        />
        <feColorMatrix
          type="matrix"
          values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0.35 0"
        />
        <feComposite in2="SourceGraphic" operator="in" result="noise" />
        <feBlend in="SourceGraphic" in2="noise" mode="multiply" />
      </filter>
    </svg>
  );
}

/// A liquid-glass panel — the standard card surface in the re-skin.
export function GlassCard({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`liquid-glass rounded-2xl ${className}`}>{children}</div>
  );
}
