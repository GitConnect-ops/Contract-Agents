import { parseAbiItem, type PublicClient } from "viem";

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
  averageRating: number;
}

/// Reconstructs an agent's reputation from on-chain HireEscrow events.
export async function getReputation(
  publicClient: PublicClient,
  hireEscrowAddress: `0x${string}`,
  agentId: bigint
): Promise<Reputation> {
  const completed = await publicClient.getLogs({
    address: hireEscrowAddress,
    event: COMPLETED_EVENT,
    args: { agentId },
    fromBlock: 0n,
    toBlock: "latest",
  });
  const reviews = await publicClient.getLogs({
    address: hireEscrowAddress,
    event: REVIEW_EVENT,
    args: { agentId },
    fromBlock: 0n,
    toBlock: "latest",
  });

  let totalEarned = 0n;
  for (const log of completed) {
    totalEarned += (log.args.amount as bigint | undefined) ?? 0n;
  }
  let ratingSum = 0;
  for (const log of reviews) {
    ratingSum += Number(log.args.rating ?? 0);
  }
  const reviewCount = reviews.length;
  return {
    jobsCompleted: completed.length,
    totalEarned,
    reviewCount,
    averageRating: reviewCount === 0 ? 0 : ratingSum / reviewCount,
  };
}
