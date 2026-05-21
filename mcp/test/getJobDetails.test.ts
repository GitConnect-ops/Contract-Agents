import { describe, it, expect, beforeAll, afterAll } from "vitest";
import type { ChildProcess } from "node:child_process";
import {
  startAnvil, stopAnvil, deployContracts, wireContracts,
  registerAgent, proposeContractJob, DEPLOYER_PK, type DeployResult,
} from "./helpers.js";
import { makeChain } from "../src/chain.js";
import { loadConfig } from "../src/config.js";
import { getJobDetails } from "../src/tools/getJobDetails.js";

let anvil: ChildProcess;
let deployed: DeployResult;

beforeAll(async () => {
  anvil = await startAnvil();
  deployed = deployContracts();
  await wireContracts(deployed);
  await registerAgent(deployed, "agent-meta-cid");
  await proposeContractJob(deployed, 1n, "brief-cid-1", "0.01");
}, 30000);

afterAll(() => stopAnvil(anvil));

function cfg() {
  return loadConfig({
    RPC_URL: "http://127.0.0.1:8545",
    AGENT_REGISTRY_ADDRESS: deployed.agentRegistry,
    HIRE_ESCROW_ADDRESS: deployed.hireEscrow,
    AGENT_PRIVATE_KEY: DEPLOYER_PK,
    AGENT_ID: "1",
    PINATA_JWT: "test",
    IPFS_GATEWAY: "https://gateway.pinata.cloud/ipfs/",
  });
}

describe("get_job_details", () => {
  it("returns on-chain job state", async () => {
    const config = cfg();
    const chain = makeChain(config);
    const res = await getJobDetails(config, chain, { jobId: 1 });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.status).toBe("Open");
      expect(res.data.mode).toBe("Contract");
      expect(res.data.briefCID).toBe("brief-cid-1");
    }
  });

  it("errors for a nonexistent job", async () => {
    const config = cfg();
    const chain = makeChain(config);
    const res = await getJobDetails(config, chain, { jobId: 999 });
    expect(res.ok).toBe(false);
  });
});
