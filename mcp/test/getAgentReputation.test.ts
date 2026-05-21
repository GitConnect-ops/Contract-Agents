import { describe, it, expect, beforeAll, afterAll } from "vitest";
import type { ChildProcess } from "node:child_process";
import {
  startAnvil, stopAnvil, deployContracts, wireContracts,
  registerAgent, type DeployResult, DEPLOYER_PK,
} from "./helpers.js";
import { makeChain } from "../src/chain.js";
import { loadConfig } from "../src/config.js";
import { getAgentReputation } from "../src/tools/getAgentReputation.js";

let anvil: ChildProcess;
let deployed: DeployResult;

beforeAll(async () => {
  anvil = await startAnvil();
  deployed = deployContracts();
  await wireContracts(deployed);
  await registerAgent(deployed, "agent-meta-cid");
}, 30000);

afterAll(() => stopAnvil(anvil));

function cfg(deployed: DeployResult) {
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

describe("get_agent_reputation", () => {
  it("returns zeroed reputation for a fresh agent", async () => {
    const config = cfg(deployed);
    const chain = makeChain(config);
    const res = await getAgentReputation(config, chain, { agentId: 1 });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.jobsCompleted).toBe(0);
      expect(res.data.reviewCount).toBe(0);
      expect(res.data.averageRating).toBe(0);
    }
  });
});
