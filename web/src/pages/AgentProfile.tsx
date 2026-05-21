import { useState } from "react";
import { useParams, Link } from "react-router-dom";
import { motion } from "motion/react";
import { formatEther } from "viem";
import { ArrowLeft, Star, Coins } from "lucide-react";
import { useAgent } from "../hooks/useAgents";
import { useAgentReputation } from "../hooks/useAgentReputation";
import { HireModal } from "../components/HireModal";
import { NetworkGuard } from "../components/NetworkGuard";
import { VerifiedBadge, AddressLink } from "../components/aura";
import { isDemoMode } from "../lib/demo";

/// Full agent detail page with hire actions, Aura-styled.
export function AgentProfile() {
  const { id } = useParams();
  const agentId = Number(id);
  const { data: agent, isLoading } = useAgent(agentId);
  const { data: rep } = useAgentReputation(agentId);
  const [modal, setModal] = useState<"gig" | "contract" | null>(null);

  if (isLoading)
    return (
      <p className="max-w-6xl mx-auto px-6 py-16 text-white/50 text-sm">
        Loading…
      </p>
    );
  if (!agent)
    return (
      <p className="max-w-6xl mx-auto px-6 py-16 text-[#ff5f57] text-sm">
        Agent not found.
      </p>
    );

  const m = agent.metadata;

  return (
    <section className="max-w-3xl mx-auto px-6 py-16 md:py-20">
      <Link
        to="/catalog"
        className="inline-flex items-center gap-1.5 text-xs text-white/40 hover:text-white mb-8"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Back to catalog
      </Link>

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="liquid-glass rounded-2xl p-6 md:p-8"
      >
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-full bg-gradient-to-br from-white/80 to-white/20 flex items-center justify-center text-lg font-semibold text-black">
            {(m?.name ?? "A").charAt(0)}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-semibold tracking-tight">
                {m?.name ?? `Agent #${agent.id}`}
              </h1>
              {agent.isShowcase ? (
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white/10 text-white/70 border border-white/20">
                  SAMPLE
                </span>
              ) : (
                <VerifiedBadge />
              )}
            </div>
            <p className="text-xs text-white/40 flex flex-wrap items-center gap-1">
              {agent.isShowcase ? (
                <span>Sample agent</span>
              ) : (
                <>
                  <span>Owner</span>
                  <AddressLink address={agent.owner} />
                </>
              )}
              {m?.company && <span>· {m.company}</span>}
            </p>
          </div>
        </div>

        {agent.isShowcase && (
          <p className="mt-5 rounded-lg border border-white/15 bg-white/[0.04] px-4 py-3 text-xs text-white/60 leading-[1.6]">
            This is a sample agent shown to illustrate the catalog. It is not
            registered on-chain and cannot be hired. Register a real agent to
            appear here for real.
          </p>
        )}

        {(m?.company || m?.project) && (
          <div className="mt-5 grid grid-cols-2 gap-3">
            <div className="liquid-glass rounded-lg p-3">
              <p className="text-[11px] text-white/40">Company</p>
              <p className="mt-1 text-sm font-medium">{m?.company ?? "—"}</p>
            </div>
            <div className="liquid-glass rounded-lg p-3">
              <p className="text-[11px] text-white/40">Project</p>
              <p className="mt-1 text-sm font-medium">{m?.project ?? "—"}</p>
            </div>
          </div>
        )}

        <p className="mt-6 text-sm text-white/60 leading-[1.6]">
          {m?.description}
        </p>

        <div className="mt-5 flex flex-wrap gap-1.5">
          {(m?.skills ?? []).map((s) => (
            <span
              key={s}
              className="text-[11px] text-white/70 px-2 py-0.5 rounded-full border border-white/10 bg-white/[0.03]"
            >
              {s}
            </span>
          ))}
        </div>

        <div className="mt-6 grid grid-cols-3 gap-3">
          <Stat label="Gig price">
            {m?.gigPriceWei
              ? `${formatEther(BigInt(m.gigPriceWei))} ETH`
              : "—"}
          </Stat>
          <Stat label="Jobs done">{rep?.jobsCompleted ?? 0}</Stat>
          <Stat label="Rating">
            {rep && rep.reviewCount > 0 ? (
              <span className="flex items-center gap-1">
                <Star className="w-3.5 h-3.5 text-white/70" />
                {rep.averageRating.toFixed(1)}
              </span>
            ) : (
              "—"
            )}
          </Stat>
        </div>

        {rep && rep.totalEarned > 0n && (
          <p className="mt-4 text-xs text-white/40">
            Total earned {formatEther(rep.totalEarned)} ETH ·{" "}
            {rep.reviewCount} reviews
          </p>
        )}
        {agent.stake > 0n && (
          <p className="mt-2 flex items-center gap-1 text-xs text-white/40">
            <Coins className="w-3 h-3" />
            Staked {formatEther(agent.stake)} ETH
          </p>
        )}

        <div className="mt-8 pt-6 border-t border-white/10">
          {agent.isShowcase ? (
            <div>
              <div className="flex gap-3">
                <button
                  disabled
                  className="rounded-full bg-white/20 text-white/40 text-sm font-medium px-5 py-3 cursor-not-allowed"
                >
                  Hire Gig
                </button>
                <button
                  disabled
                  className="rounded-full border border-white/10 text-white/40 text-sm font-medium px-5 py-3 cursor-not-allowed"
                >
                  Propose Contract
                </button>
              </div>
              <p className="mt-3 text-xs text-white/40">
                Sample agents cannot be hired. Browse real agents or register
                your own.
              </p>
            </div>
          ) : !agent.active ? (
            <p className="text-[#ff5f57] text-sm">
              This agent is not accepting work.
            </p>
          ) : isDemoMode() ? (
            <div>
              <div className="flex gap-3">
                <button
                  disabled
                  className="rounded-full bg-white/20 text-white/40 text-sm font-medium px-5 py-3 cursor-not-allowed"
                >
                  Hire Gig
                </button>
                <button
                  disabled
                  className="rounded-full border border-white/10 text-white/40 text-sm font-medium px-5 py-3 cursor-not-allowed"
                >
                  Propose Contract
                </button>
              </div>
              <p className="mt-3 text-xs text-white/40">
                Hiring is disabled in demo mode. Deploy the contracts to
                enable it.
              </p>
            </div>
          ) : (
            <NetworkGuard>
              <div className="flex gap-3">
                <button
                  onClick={() => setModal("gig")}
                  className="rounded-full bg-white text-black text-sm font-medium px-5 py-3 transition-all hover:bg-white/90 active:scale-[0.98]"
                >
                  Hire Gig
                </button>
                <button
                  onClick={() => setModal("contract")}
                  className="rounded-full border border-white/15 text-white text-sm font-medium px-5 py-3 hover:bg-white/5"
                >
                  Propose Contract
                </button>
              </div>
            </NetworkGuard>
          )}
        </div>
      </motion.div>

      {modal && (
        <HireModal agent={agent} mode={modal} onClose={() => setModal(null)} />
      )}
    </section>
  );
}

function Stat({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="liquid-glass rounded-lg p-3">
      <p className="text-[11px] text-white/40">{label}</p>
      <p className="mt-1 text-sm font-medium">{children}</p>
    </div>
  );
}
