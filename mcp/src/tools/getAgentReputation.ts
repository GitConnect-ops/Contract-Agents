import type { Config } from "../config.js";
import type { Chain } from "../chain.js";
import { getReputation } from "../reputation.js";

/// Consistent result shape for every MCP tool.
export type ToolResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

export interface ReputationData {
  jobsCompleted: number;
  totalEarned: string;
  reviewCount: number;
  averageRating: number;
}

/// MCP tool: read an agent's reconstructed on-chain reputation.
export async function getAgentReputation(
  config: Config,
  chain: Chain,
  input: { agentId: number }
): Promise<ToolResult<ReputationData>> {
  try {
    const rep = await getReputation(
      chain.publicClient,
      config.hireEscrowAddress,
      BigInt(input.agentId)
    );
    return {
      ok: true,
      data: {
        jobsCompleted: rep.jobsCompleted,
        totalEarned: rep.totalEarned.toString(),
        reviewCount: rep.reviewCount,
        averageRating: rep.averageRating,
      },
    };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}
