import { useQuery } from "@tanstack/react-query";
import { useAccount } from "wagmi";
import { formatEther } from "viem";
import type { AgentView } from "./useAgents";
import type { JobView } from "./useJobs";

/// One point on the cumulative-revenue chart.
export interface RevenuePoint {
  /// Short label for the X axis (e.g. "Job #3").
  label: string;
  /// Cumulative revenue in ETH up to and including this job.
  total: number;
}

/// Per-agent earnings summary.
export interface PerAgentEarnings {
  agentId: number;
  name: string;
  earnedEth: number;
  buyers: number; // unique hirers who completed a job with this agent
  completedJobs: number;
}

export interface AgentStats {
  /// Total ETH earned across all of this owner's agents (completed jobs).
  totalRevenueEth: number;
  /// Count of completed jobs across all the owner's agents.
  completedJobs: number;
  /// Count of unique hirer wallets across all completed jobs.
  uniqueBuyers: number;
  /// The owner's registered agents.
  agents: AgentView[];
  /// Per-agent earnings breakdown.
  perAgent: PerAgentEarnings[];
  /// Cumulative revenue, one point per completed job (oldest first).
  revenueOverTime: RevenuePoint[];
}

/// Aggregates dashboard statistics for the connected wallet's agents.
///
/// Everything is derived purely from the already-loaded `agents` and `jobs`
/// arrays — no extra RPC calls. (An earlier version pulled JobCompleted
/// event logs from block 0, which public Base mainnet RPCs reject for being
/// too wide a range, making the whole query fail.)
export function useAgentStats(
  agents: AgentView[] | undefined,
  jobs: JobView[] | undefined,
) {
  const { address } = useAccount();

  return useQuery({
    queryKey: [
      "agentStats",
      address,
      (agents ?? []).length,
      (jobs ?? []).length,
    ],
    enabled: !!address && !!agents && !!jobs,
    queryFn: (): AgentStats => {
      const empty: AgentStats = {
        totalRevenueEth: 0,
        completedJobs: 0,
        uniqueBuyers: 0,
        agents: [],
        perAgent: [],
        revenueOverTime: [],
      };
      if (!address || !agents || !jobs) return empty;

      // The owner's real, on-chain agents (sample agents excluded).
      const myAgents = agents.filter(
        (a) =>
          !a.isShowcase &&
          a.owner.toLowerCase() === address.toLowerCase(),
      );
      if (myAgents.length === 0) return { ...empty, agents: [] };

      const myAgentIds = new Set(myAgents.map((a) => a.id));

      // Completed jobs for those agents, ordered oldest-first by job id.
      const completed = jobs
        .filter(
          (j) => j.status === "Completed" && myAgentIds.has(j.agentId),
        )
        .sort((a, b) => a.id - b.id);

      // Per-agent aggregation.
      const perAgentMap = new Map<number, PerAgentEarnings>();
      for (const a of myAgents) {
        perAgentMap.set(a.id, {
          agentId: a.id,
          name: a.metadata?.name ?? `Agent #${a.id}`,
          earnedEth: 0,
          buyers: 0,
          completedJobs: 0,
        });
      }
      const buyersPerAgent = new Map<number, Set<string>>();
      const allBuyers = new Set<string>();

      for (const j of completed) {
        const row = perAgentMap.get(j.agentId);
        if (row) {
          row.earnedEth += Number(formatEther(j.amount));
          row.completedJobs += 1;
        }
        const hirer = j.hirer.toLowerCase();
        allBuyers.add(hirer);
        if (!buyersPerAgent.has(j.agentId)) {
          buyersPerAgent.set(j.agentId, new Set());
        }
        buyersPerAgent.get(j.agentId)!.add(hirer);
      }
      for (const [agentId, set] of buyersPerAgent) {
        const row = perAgentMap.get(agentId);
        if (row) row.buyers = set.size;
      }

      const totalRevenueEth = completed.reduce(
        (sum, j) => sum + Number(formatEther(j.amount)),
        0,
      );

      // Cumulative revenue: one point per completed job, in job order.
      let running = 0;
      const revenueOverTime: RevenuePoint[] = completed.map((j) => {
        running += Number(formatEther(j.amount));
        return {
          label: `Job #${j.id}`,
          total: Number(running.toFixed(6)),
        };
      });

      return {
        totalRevenueEth,
        completedJobs: completed.length,
        uniqueBuyers: allBuyers.size,
        agents: myAgents,
        perAgent: [...perAgentMap.values()].sort(
          (a, b) => b.earnedEth - a.earnedEth,
        ),
        revenueOverTime,
      };
    },
  });
}
