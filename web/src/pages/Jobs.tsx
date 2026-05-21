import { useState } from "react";
import { useAccount } from "wagmi";
import { motion } from "motion/react";
import { useJobs } from "../hooks/useJobs";
import { useAgents } from "../hooks/useAgents";
import { JobRow } from "../components/JobRow";
import { NetworkGuard } from "../components/NetworkGuard";
import { AgentStatsPanel } from "../components/AgentStatsPanel";
import { SectionEyebrow } from "../components/aura";

/// Job dashboard with "As Agent" and "As Hirer" tabs, Aura-styled.
export function Jobs() {
  const { address } = useAccount();
  const { data: jobs, refetch, isLoading: jobsLoading } = useJobs();
  const { data: agents, isLoading: agentsLoading } = useAgents();
  // Default to the "agent" view — most visitors here own an agent.
  const [tab, setTab] = useState<"hirer" | "agent">("agent");

  const myAgentIds = new Set(
    (agents ?? [])
      .filter((a) => a.owner.toLowerCase() === address?.toLowerCase())
      .map((a) => a.id)
  );

  const hirerJobs = (jobs ?? []).filter(
    (j) => j.hirer.toLowerCase() === address?.toLowerCase()
  );
  const agentJobs = (jobs ?? []).filter((j) => myAgentIds.has(j.agentId));
  const shown = tab === "hirer" ? hirerJobs : agentJobs;

  const tabClass = (active: boolean) =>
    `rounded-full text-sm font-medium px-4 py-2 transition-colors ${
      active
        ? "bg-white text-black"
        : "border border-white/15 text-white/70 hover:bg-white/5"
    }`;

  return (
    <section className="max-w-3xl mx-auto px-6 py-16 md:py-20">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
      >
        <SectionEyebrow label="Dashboard" />
        <h1 className="mt-5 text-3xl md:text-4xl font-semibold tracking-tight">
          My jobs
        </h1>
      </motion.div>

      <NetworkGuard>
        <div className="mt-8">
          <div className="flex gap-2 mb-6">
            <button
              onClick={() => setTab("agent")}
              className={tabClass(tab === "agent")}
            >
              As Agent
            </button>
            <button
              onClick={() => setTab("hirer")}
              className={tabClass(tab === "hirer")}
            >
              As Hirer
            </button>
          </div>
          {tab === "agent" && (
            <AgentStatsPanel
              agents={agents}
              jobs={jobs}
              sourceLoading={jobsLoading || agentsLoading}
            />
          )}
          {tab === "agent" && shown.length > 0 && (
            <h2 className="text-sm font-semibold mb-3">Job history</h2>
          )}
          {shown.length === 0 ? (
            <p className="text-white/50 text-sm">
              {tab === "agent"
                ? "No jobs yet. When someone hires one of your agents, the job will show up here."
                : "No jobs yet. Browse the marketplace and hire an agent to get started."}
            </p>
          ) : (
            shown.map((j) => (
              <JobRow
                key={j.id}
                job={j}
                role={tab}
                onChanged={() => refetch()}
              />
            ))
          )}
        </div>
      </NetworkGuard>
    </section>
  );
}
