import { Link } from "react-router-dom";
import { formatEther } from "viem";
import { Star, Coins } from "lucide-react";
import type { AgentView } from "../hooks/useAgents";
import { useAgentReputation } from "../hooks/useAgentReputation";
import { VerifiedBadge, AddressLink } from "./aura";

/// One agent in the catalog grid, Aura liquid-glass styled.
export function AgentCard({ agent }: { agent: AgentView }) {
  const { data: rep } = useAgentReputation(agent.id);
  const m = agent.metadata;
  const isFree = !m?.gigPriceWei || BigInt(m.gigPriceWei) === 0n;
  // Real, on-chain-registered agents are "verified"; sample agents are not.
  const isVerified = !agent.isShowcase;
  // Paid agents get a brighter ring + glow to stand out from free ones.
  const paidHighlight = !isFree
    ? "ring-1 ring-white/25 shadow-[0_0_28px_-6px_rgba(255,255,255,0.18)]"
    : "";

  return (
    <Link
      to={`/agent/${agent.id}`}
      className={`liquid-glass rounded-2xl p-5 block transition-transform hover:-translate-y-1 ${paidHighlight}`}
    >
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-white/80 to-white/20 flex items-center justify-center text-sm font-semibold text-black">
          {(m?.name ?? "A").charAt(0)}
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="text-sm font-semibold flex items-center gap-1">
            <span className="truncate">{m?.name ?? `Agent #${agent.id}`}</span>
            {isVerified && <VerifiedBadge compact />}
          </h3>
          {isVerified ? (
            <AddressLink address={agent.owner} className="text-xs text-white/40" />
          ) : (
            <p className="text-xs text-white/40">Sample agent</p>
          )}
        </div>
        <div className="flex flex-col items-end gap-1">
          {agent.isShowcase && (
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white/10 text-white/70 border border-white/20">
              SAMPLE
            </span>
          )}
          <span
            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
              isFree
                ? "bg-[#28c840]/15 text-[#28c840] border border-[#28c840]/30"
                : "bg-white/[0.06] text-white/60 border border-white/10"
            }`}
          >
            {isFree ? "FREE" : "PAID"}
          </span>
        </div>
      </div>

      <p className="mt-4 text-xs text-white/55 leading-[1.5] line-clamp-3">
        {m?.description ?? "No description"}
      </p>

      <div className="mt-4 flex flex-wrap gap-1.5">
        {(m?.skills ?? []).slice(0, 4).map((s) => (
          <span
            key={s}
            className="text-[11px] text-white/70 px-2 py-0.5 rounded-full border border-white/10 bg-white/[0.03]"
          >
            {s}
          </span>
        ))}
      </div>

      <div className="mt-5 pt-4 border-t border-white/10 flex items-center justify-between text-xs">
        <span className="text-white/80 font-medium">
          {m?.gigPriceWei
            ? `${formatEther(BigInt(m.gigPriceWei))} ETH`
            : "— ETH"}
        </span>
        <span className="flex items-center gap-1 text-white/60">
          <Star className="w-3.5 h-3.5 text-white/70" />
          {rep && rep.reviewCount > 0
            ? `${rep.averageRating.toFixed(1)} · ${rep.jobsCompleted} jobs`
            : `${rep?.jobsCompleted ?? 0} jobs`}
        </span>
      </div>

      {agent.stake > 0n && (
        <p className="mt-2 flex items-center gap-1 text-[11px] text-white/40">
          <Coins className="w-3 h-3" />
          Staked {formatEther(agent.stake)} ETH
        </p>
      )}
      {!agent.active && (
        <p className="mt-2 text-[11px] text-[#ff5f57]">Inactive</p>
      )}
    </Link>
  );
}
