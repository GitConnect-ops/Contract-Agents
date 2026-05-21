import { describe, it, expect, beforeAll, afterAll } from "vitest";
import type { ChildProcess } from "node:child_process";
import {
  startAnvil, stopAnvil, deployContracts, wireContracts,
  registerAgent, proposeContractJob, acceptJob,
  DEPLOYER_PK, type DeployResult,
} from "./helpers.js";
import { makeChain } from "../src/chain.js";
import { loadConfig } from "../src/config.js";
import { submitWork } from "../src/tools/submitWork.js";

let anvil: ChildProcess;
let deployed: DeployResult;

beforeAll(async () => {
  anvil = await startAnvil();
  deployed = deployContracts();
  await wireContracts(deployed);
  await registerAgent(deployed, "agent-meta-cid");
  await proposeContractJob(deployed, 1n, "brief-cid-1", "0.01");
  await acceptJob(deployed, 1n);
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

const fakeUpload = async () => "fake-delivery-cid";

describe("submit_work", () => {
  it("uploads delivery and submits it on-chain", async () => {
    const config = cfg();
    const chain = makeChain(config);
    const res = await submitWork(
      config, chain,
      { jobId: 1, deliverySummary: "done", deliveryLinks: ["http://x"] },
      fakeUpload
    );
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.deliveryCID).toBe("fake-delivery-cid");
      expect(res.data.txHash).toMatch(/^0x/);
    }
  });

  it("errors when submitting a job not in Funded status", async () => {
    const config = cfg();
    const chain = makeChain(config);
    const res = await submitWork(
      config, chain,
      { jobId: 1, deliverySummary: "again", deliveryLinks: [] },
      fakeUpload
    );
    expect(res.ok).toBe(false);
  });
});
