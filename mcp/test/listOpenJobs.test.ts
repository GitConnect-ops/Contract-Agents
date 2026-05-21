import { describe, it, expect, beforeAll, afterAll } from "vitest";
import type { ChildProcess } from "node:child_process";
import {
  startAnvil, stopAnvil, deployContracts, wireContracts,
  registerAgent, proposeContractJob, DEPLOYER_PK, type DeployResult,
} from "./helpers.js";
import { makeChain } from "../src/chain.js";
import { loadConfig } from "../src/config.js";
import { listOpenJobs } from "../src/tools/listOpenJobs.js";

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

describe("list_open_jobs", () => {
  it("lists the open contract job for this agent", async () => {
    const config = cfg();
    const chain = makeChain(config);
    const res = await listOpenJobs(config, chain);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.length).toBe(1);
      expect(res.data[0].jobId).toBe(1);
      expect(res.data[0].agentId).toBe(1);
      expect(res.data[0].briefCID).toBe("brief-cid-1");
    }
  });
});
