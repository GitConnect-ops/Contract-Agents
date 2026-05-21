import { useQuery } from "@tanstack/react-query";
import { usePublicClient } from "wagmi";
import { AGENT_REGISTRY_ABI, AGENT_REGISTRY_ADDRESS } from "../contracts";
import { fetchJSON, type AgentMetadata } from "../lib/ipfs";
import { isDemoMode, isShowcaseMode, DEMO_AGENTS } from "../lib/demo";

export interface AgentView {
  id: number;
  owner: `0x${string}`;
  metadataCID: string;
  active: boolean;
  stake: bigint;
  activeJobs: bigint;
  busy: boolean; // derived: activeJobs > 0
  metadata: AgentMetadata | null;
  /// True for illustrative sample agents (demo / showcase mode). These have
  /// no real wallet and cannot be hired — the UI badges them "SAMPLE".
  isShowcase?: boolean;
}

/// Reads all registered agents and resolves their IPFS metadata.
///
/// In showcase mode the real on-chain agents are listed first, followed by
/// the sample agents, so a freshly launched catalog still looks populated.
export function useAgents() {
  const client = usePublicClient();

  return useQuery({
    queryKey: ["agents", isDemoMode(), isShowcaseMode()],
    enabled: isDemoMode() || !!client,
    queryFn: async (): Promise<AgentView[]> => {
      // Demo mode: no contracts deployed — serve sample agents only.
      if (isDemoMode()) return DEMO_AGENTS;

      const onChain: AgentView[] = [];
      if (client) {
        const count = (await client.readContract({
          address: AGENT_REGISTRY_ADDRESS,
          abi: AGENT_REGISTRY_ABI,
          functionName: "nextAgentId",
        })) as bigint;

        for (let i = 1n; i <= count; i++) {
          const [owner, metadataCID, active, stake, activeJobs] =
            await client.readContract({
              address: AGENT_REGISTRY_ADDRESS,
              abi: AGENT_REGISTRY_ABI,
              functionName: "agents",
              args: [i],
            });

          const metadata = await fetchJSON<AgentMetadata>(metadataCID);
          onChain.push({
            id: Number(i),
            owner,
            metadataCID,
            active,
            stake,
            activeJobs,
            busy: activeJobs > 0n,
            metadata,
            isShowcase: false,
          });
        }
      }

      // Showcase mode: append sample agents, re-id'd so they never collide
      // with real on-chain ids.
      if (isShowcaseMode()) {
        const offset = 1_000_000;
        const samples = DEMO_AGENTS.map((a) => ({
          ...a,
          id: offset + a.id,
        }));
        return [...onChain, ...samples];
      }

      return onChain;
    },
  });
}

/// Maps a (possibly re-id'd) showcase agent id back to its DEMO_AGENTS id,
/// so reputation lookups still resolve. Returns the id unchanged otherwise.
export function showcaseSourceId(id: number): number {
  const offset = 1_000_000;
  return id >= offset ? id - offset : id;
}

/// Reads a single agent by id, derived from the full agent list.
export function useAgent(id: number) {
  const all = useAgents();
  return {
    ...all,
    data: all.data?.find((a) => a.id === id),
  };
}
