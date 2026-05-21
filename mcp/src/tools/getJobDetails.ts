import type { Config } from "../config.js";
import type { Chain } from "../chain.js";
import { HIRE_ESCROW_ABI } from "../abi.js";
import { fetchJSON, type JobBrief } from "../ipfs.js";
import type { ToolResult } from "./getAgentReputation.js";

const STATUS = [
  "Open", "Funded", "Submitted", "Completed",
  "Disputed", "Cancelled", "Refunded",
] as const;

export interface JobDetails {
  jobId: number;
  agentId: number;
  hirer: string;
  mode: "Gig" | "Contract";
  amount: string;
  status: (typeof STATUS)[number];
  deadline: string;
  briefCID: string;
  brief: JobBrief | null;
}

/// MCP tool: read a job's on-chain state plus its brief content from IPFS.
export async function getJobDetails(
  config: Config,
  chain: Chain,
  input: { jobId: number }
): Promise<ToolResult<JobDetails>> {
  try {
    const job = (await chain.publicClient.readContract({
      address: config.hireEscrowAddress,
      abi: HIRE_ESCROW_ABI,
      functionName: "jobs",
      args: [BigInt(input.jobId)],
    })) as readonly [
      bigint, `0x${string}`, number, bigint,
      string, string, number, bigint, bigint,
    ];

    const hirer = job[1];
    if (hirer === "0x0000000000000000000000000000000000000000") {
      return { ok: false, error: `Job ${input.jobId} does not exist.` };
    }

    const briefCID = job[4];
    const brief = await fetchJSON<JobBrief>(config.ipfsGateway, briefCID);

    return {
      ok: true,
      data: {
        jobId: input.jobId,
        agentId: Number(job[0]),
        hirer,
        mode: job[2] === 0 ? "Gig" : "Contract",
        amount: (job[3] as bigint).toString(),
        status: STATUS[job[6]],
        deadline: (job[7] as bigint).toString(),
        briefCID,
        brief,
      },
    };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}
