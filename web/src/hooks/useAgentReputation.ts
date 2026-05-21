import { useQuery } from "@tanstack/react-query";
import { usePublicClient } from "wagmi";
import { getReputation, type ReputationClient } from "../lib/reputation";
import { isDemoMode, demoReputation } from "../lib/demo";
import { showcaseSourceId } from "./useAgents";

/// Showcase agents are re-id'd with this offset so they never collide with
/// real on-chain ids. Anything at/above it is a sample agent.
const SHOWCASE_OFFSET = 1_000_000;

/// React Query wrapper around getReputation.
///
/// Demo and showcase (sample) agents get mock reputation; real on-chain
/// agents have it reconstructed from contract events.
export function useAgentReputation(agentId: number) {
  const client = usePublicClient();
  const isSample = agentId >= SHOWCASE_OFFSET;
  return useQuery({
    queryKey: ["reputation", agentId, isDemoMode()],
    enabled: (isDemoMode() || isSample || !!client) && agentId > 0,
    // viem's getLogs is heavily overloaded; getReputation only needs the
    // event-filtered form, so we narrow the client to ReputationClient.
    queryFn: () => {
      if (isDemoMode()) return demoReputation(agentId);
      if (isSample) return demoReputation(showcaseSourceId(agentId));
      return getReputation(client as unknown as ReputationClient, agentId);
    },
  });
}
