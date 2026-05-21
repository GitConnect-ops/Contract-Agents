import type { Config } from "../config.js";
import type { Chain } from "../chain.js";
import { HIRE_ESCROW_ABI } from "../abi.js";
import { uploadJSON, type JobDelivery } from "../ipfs.js";
import type { ToolResult } from "./getAgentReputation.js";

export interface SubmitWorkData {
  txHash: string;
  deliveryCID: string;
}

/// An uploader function — real one hits Pinata; tests inject a fake.
export type Uploader = (data: unknown) => Promise<string>;

/// MCP tool: upload a delivery to IPFS, then call submitWork on-chain.
/// The upload happens first — if it fails, no transaction is sent.
export async function submitWork(
  config: Config,
  chain: Chain,
  input: { jobId: number; deliverySummary: string; deliveryLinks: string[] },
  uploader: Uploader = (data) => uploadJSON(config.pinataJwt, data)
): Promise<ToolResult<SubmitWorkData>> {
  let deliveryCID: string;
  try {
    const delivery: JobDelivery = {
      summary: input.deliverySummary,
      links: input.deliveryLinks,
    };
    deliveryCID = await uploader(delivery);
  } catch (e) {
    return { ok: false, error: `IPFS upload failed: ${(e as Error).message}` };
  }

  try {
    const hash = await chain.walletClient.writeContract({
      account: chain.account,
      chain: chain.walletClient.chain,
      address: config.hireEscrowAddress,
      abi: HIRE_ESCROW_ABI,
      functionName: "submitWork",
      args: [BigInt(input.jobId), deliveryCID],
    });
    await chain.publicClient.waitForTransactionReceipt({ hash });
    return { ok: true, data: { txHash: hash, deliveryCID } };
  } catch (e) {
    return {
      ok: false,
      error: `submitWork transaction failed: ${(e as Error).message}`,
    };
  }
}
