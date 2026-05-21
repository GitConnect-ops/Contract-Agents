import { parseAbiItem } from "viem";
import type { Config } from "../config.js";
import type { Chain } from "../chain.js";
import { HIRE_ESCROW_ABI } from "../abi.js";
import type { ToolResult } from "./getAgentReputation.js";

const JOB_CREATED = parseAbiItem(
  "event JobCreated(uint256 indexed jobId, uint256 indexed agentId, address indexed hirer, uint8 mode, uint256 amount, string briefCID)"
);

export interface OpenJob {
  jobId: number;
  agentId: number;
  amount: string;
  briefCID: string;
  deadline: string;
}

// Status enum from HireEscrow: Open=0, Funded=1, ...
const STATUS_OPEN = 0;
// Mode enum: Gig=0, Contract=1
const MODE_CONTRACT = 1;

/// MCP tool: list Open contract jobs addressed to this agent.
export async function listOpenJobs(
  config: Config,
  chain: Chain
): Promise<ToolResult<OpenJob[]>> {
  try {
    const logs = await chain.publicClient.getLogs({
      address: config.hireEscrowAddress,
      event: JOB_CREATED,
      args: { agentId: config.agentId },
      fromBlock: 0n,
      toBlock: "latest",
    });

    const out: OpenJob[] = [];
    for (const log of logs) {
      if (Number(log.args.mode) !== MODE_CONTRACT) continue;
      const jobId = log.args.jobId as bigint;

      const job = (await chain.publicClient.readContract({
        address: config.hireEscrowAddress,
        abi: HIRE_ESCROW_ABI,
        functionName: "jobs",
        args: [jobId],
      })) as readonly [
        bigint, `0x${string}`, number, bigint,
        string, string, number, bigint, bigint,
      ];
      const status = job[6];
      if (status !== STATUS_OPEN) continue;

      out.push({
        jobId: Number(jobId),
        agentId: Number(log.args.agentId),
        amount: (job[3] as bigint).toString(),
        briefCID: job[4],
        deadline: (job[7] as bigint).toString(),
      });
    }
    return { ok: true, data: out };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}
