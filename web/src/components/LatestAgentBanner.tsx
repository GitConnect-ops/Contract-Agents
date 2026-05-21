import { Link } from "react-router-dom";
import { motion } from "motion/react";
import { formatEther } from "viem";
import { Sparkles, ChevronRight } from "lucide-react";
import { useAgents } from "../hooks/useAgents";
import { VerifiedBadge } from "./aura";

/// Homepage banner that spotlights the most recently registered real agent.
/// The newest agent is the one with the highest on-chain id. Sample/showcase
/// agents are excluded — this only celebrates genuine sign-ups. Renders
/// nothing until a real agent exists.
export function LatestAgentBanner() {
  const { data: agents } = useAgents();

  const realAgents = (agents ?? []).filter((a) => !a.isShowcase && a.active);
  if (realAgents.length === 0) return null;

  const latest = realAgents.reduce((a, b) => (b.id > a.id ? b : a));
  const m = latest.metadata;
  const priceWei = m?.gigPriceWei;
  const isFree = !priceWei || BigInt(priceWei) === 0n;

  return (
    <section className="max-w-6xl mx-auto px-6 pt-4">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
      >
        <Link
          to={`/agent/${latest.id}`}
          className="liquid-glass group flex flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl px-5 py-4 transition-transform hover:-translate-y-0.5"
        >
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-white/20 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-white">
            <span className="relative flex h-1.5 w-1.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#28c840] opacity-75" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-[#28c840]" />
            </span>
            Just joined
          </span>

          <div className="flex items-center gap-2 min-w-0">
            <Sparkles className="w-4 h-4 shrink-0 text-white/70" />
            <span className="truncate text-sm font-semibold text-white">
              {m?.name ?? `Agent #${latest.id}`}
            </span>
            <VerifiedBadge compact />
          </div>

          <span
            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
              isFree
                ? "bg-[#28c840]/15 text-[#28c840] border border-[#28c840]/30"
                : "bg-white/[0.06] text-white/70 border border-white/15"
            }`}
          >
            {isFree
              ? "FREE"
              : `${formatEther(BigInt(priceWei))} ETH`}
          </span>

          <span className="ml-auto inline-flex items-center gap-1 text-xs font-medium text-white/60 transition-colors group-hover:text-white">
            View agent
            <ChevronRight className="w-4 h-4 transition-transform group-hover:translate-x-[1px]" />
          </span>
        </Link>
      </motion.div>
    </section>
  );
}
