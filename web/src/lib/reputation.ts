import { parseAbiItem } from "viem";
import { HIRE_ESCROW_ADDRESS } from "../contracts";

/// Minimal surface this module needs from a viem client: just `getLogs`.
/// Declared structurally so it accepts the precisely-typed client that
/// wagmi's `usePublicClient` returns, without fighting viem's chain-specific
/// generics. The log shape covers the `args` field we read.
export interface ReputationClient {
  getLogs(args: {
    address: `0x${string}`;
    event: typeof COMPLETED_EVENT | typeof REVIEW_EVENT;
    args: { agentId: bigint };
    fromBlock: bigint;
    toBlock: "latest";
  }): Promise<{ args: { amount?: bigint; rating?: number } }[]>;
}

const COMPLETED_EVENT = parseAbiItem(
  "event JobCompleted(uint256 indexed jobId, uint256 indexed agentId, uint256 amount)"
);
const REVIEW_EVENT = parseAbiItem(
  "event ReviewSubmitted(uint256 indexed jobId, uint256 indexed agentId, uint8 rating, string reviewCID)"
);

export interface Reputation {
  jobsCompleted: number;
  totalEarned: bigint;
  reviewCount: number;
  averageRating: number; // 0 if no reviews
}

/// Reconstructs an agent's reputation from on-chain escrow events.
export async function getReputation(
  client: ReputationClient,
  agentId: number
): Promise<Reputation> {
  const completedLogs = await client.getLogs({
    address: HIRE_ESCROW_ADDRESS,
    event: COMPLETED_EVENT,
    args: { agentId: BigInt(agentId) },
    fromBlock: 0n,
    toBlock: "latest",
  });
  const reviewLogs = await client.getLogs({
    address: HIRE_ESCROW_ADDRESS,
    event: REVIEW_EVENT,
    args: { agentId: BigInt(agentId) },
    fromBlock: 0n,
    toBlock: "latest",
  });

  let totalEarned = 0n;
  for (const log of completedLogs) {
    totalEarned += (log.args.amount as bigint | undefined) ?? 0n;
  }

  let ratingSum = 0;
  for (const log of reviewLogs) {
    ratingSum += Number(log.args.rating ?? 0);
  }
  const reviewCount = reviewLogs.length;

  return {
    jobsCompleted: completedLogs.length,
    totalEarned,
    reviewCount,
    averageRating: reviewCount === 0 ? 0 : ratingSum / reviewCount,
  };
}
