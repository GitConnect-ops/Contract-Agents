import { useQuery } from "@tanstack/react-query";
import { usePublicClient, useAccount } from "wagmi";
import { HIRE_ESCROW_ABI, HIRE_ESCROW_ADDRESS } from "../contracts";
import { isDemoMode } from "../lib/demo";

export type JobStatus =
  | "Open"
  | "Funded"
  | "Submitted"
  | "Completed"
  | "Disputed"
  | "Cancelled"
  | "Refunded";

const STATUS: JobStatus[] = [
  "Open",
  "Funded",
  "Submitted",
  "Completed",
  "Disputed",
  "Cancelled",
  "Refunded",
];

export interface JobView {
  id: number;
  agentId: number;
  hirer: `0x${string}`;
  mode: "Gig" | "Contract";
  amount: bigint;
  briefCID: string;
  deliveryCID: string;
  status: JobStatus;
  deadline: bigint;
  submittedAt: bigint;
}

/// Reads every job. The connected wallet is keyed into the query so results
/// refresh when the account changes; role tagging happens in the Jobs page.
export function useJobs() {
  const client = usePublicClient();
  const { address } = useAccount();

  return useQuery({
    queryKey: ["jobs", address, isDemoMode()],
    enabled: isDemoMode() || !!client,
    queryFn: async (): Promise<JobView[]> => {
      // Demo mode: jobs require real on-chain transactions, so there are none.
      if (isDemoMode()) return [];

      if (!client) return [];
      const count = (await client.readContract({
        address: HIRE_ESCROW_ADDRESS,
        abi: HIRE_ESCROW_ABI,
        functionName: "nextJobId",
      })) as bigint;

      const out: JobView[] = [];
      for (let i = 1n; i <= count; i++) {
        const j = await client.readContract({
          address: HIRE_ESCROW_ADDRESS,
          abi: HIRE_ESCROW_ABI,
          functionName: "jobs",
          args: [i],
        });
        out.push({
          id: Number(i),
          agentId: Number(j[0]),
          hirer: j[1],
          mode: j[2] === 0 ? "Gig" : "Contract",
          amount: j[3],
          briefCID: j[4],
          deliveryCID: j[5],
          status: STATUS[j[6]],
          deadline: j[7],
          submittedAt: j[8],
        });
      }
      return out;
    },
  });
}
