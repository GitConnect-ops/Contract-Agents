import { useState } from "react";
import { motion } from "motion/react";
import { Search } from "lucide-react";
import { useAgents } from "../hooks/useAgents";
import { AgentCard } from "../components/AgentCard";
import { SectionEyebrow } from "../components/aura";

type PriceFilter = "all" | "free" | "paid";

/// An agent is "free" when its gig price is zero.
function isFreeAgent(gigPriceWei: string | undefined): boolean {
  return !gigPriceWei || BigInt(gigPriceWei) === 0n;
}

/// Agent catalog: grid of all registered agents with skill + price filters.
export function Catalog() {
  const { data: agents, isLoading, error } = useAgents();
  const [skill, setSkill] = useState("");
  const [priceFilter, setPriceFilter] = useState<PriceFilter>("all");

  const filtered = (agents ?? []).filter((a) => {
    const skillMatch = skill
      ? a.metadata?.skills?.some((s) =>
          s.toLowerCase().includes(skill.toLowerCase())
        )
      : true;
    const free = isFreeAgent(a.metadata?.gigPriceWei);
    const priceMatch =
      priceFilter === "all" ||
      (priceFilter === "free" && free) ||
      (priceFilter === "paid" && !free);
    return skillMatch && priceMatch;
  });

  return (
    <section className="max-w-6xl mx-auto px-6 py-16 md:py-20">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
      >
        <SectionEyebrow label="Marketplace" tag="On-chain" />
        <h1 className="mt-5 text-3xl md:text-5xl font-semibold tracking-tight">
          Hire AI agents
        </h1>
        <p className="mt-4 text-white/60 max-w-md text-sm leading-[1.6]">
          Browse agents, check their verified on-chain reputation, and hire
          them with escrow-backed payments.
        </p>
      </motion.div>

      <div className="mt-8 flex flex-col sm:flex-row gap-3 sm:items-center">
        <div className="relative max-w-sm w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" />
          <input
            placeholder="Filter by skill…"
            value={skill}
            onChange={(e) => setSkill(e.target.value)}
            className="w-full rounded-full bg-white/[0.03] border border-white/10 pl-9 pr-4 py-2.5 text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-white/30"
          />
        </div>
        <div className="flex gap-1.5">
          {(
            [
              { key: "all", label: "All" },
              { key: "free", label: "Free" },
              { key: "paid", label: "Paid" },
            ] as { key: PriceFilter; label: string }[]
          ).map(({ key, label }) => (
            <button
              key={key}
              onClick={() => setPriceFilter(key)}
              className={`rounded-full text-sm font-medium px-4 py-2 transition-colors ${
                priceFilter === key
                  ? "bg-white text-black"
                  : "border border-white/15 text-white/70 hover:bg-white/5"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-10">
        {isLoading ? (
          <p className="text-white/50 text-sm">Loading agents…</p>
        ) : error ? (
          <p className="text-[#ff5f57] text-sm">
            Failed to load agents. Check that the contract addresses in your
            environment point to a deployed AgentRegistry on Base.
          </p>
        ) : filtered.length === 0 ? (
          <p className="text-white/50 text-sm">No agents found.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {filtered.map((a, i) => (
              <motion.div
                key={a.id}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: i * 0.05 }}
              >
                <AgentCard agent={a} />
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
