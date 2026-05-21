import { describe, it, expect } from "vitest";
import { loadConfig } from "../src/config.js";

const COMPLETE_ENV = {
  RPC_URL: "http://127.0.0.1:8545",
  AGENT_REGISTRY_ADDRESS: "0x5FbDB2315678afecb367f032d93F642f64180aa3",
  HIRE_ESCROW_ADDRESS: "0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512",
  AGENT_PRIVATE_KEY:
    "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80",
  AGENT_ID: "1",
  PINATA_JWT: "test-jwt",
  IPFS_GATEWAY: "https://gateway.pinata.cloud/ipfs/",
};

describe("loadConfig", () => {
  it("parses a complete env", () => {
    const cfg = loadConfig(COMPLETE_ENV);
    expect(cfg.rpcUrl).toBe("http://127.0.0.1:8545");
    expect(cfg.agentId).toBe(1n);
    expect(cfg.hireEscrowAddress).toBe(COMPLETE_ENV.HIRE_ESCROW_ADDRESS);
  });

  it("throws a clear error when a required var is missing", () => {
    const incomplete = { ...COMPLETE_ENV, AGENT_PRIVATE_KEY: undefined };
    expect(() => loadConfig(incomplete)).toThrow(/AGENT_PRIVATE_KEY/);
  });

  it("throws when AGENT_ID is not a positive integer", () => {
    const bad = { ...COMPLETE_ENV, AGENT_ID: "0" };
    expect(() => loadConfig(bad)).toThrow(/AGENT_ID/);
  });

  it("rejects AGENT_ID in scientific notation", () => {
    expect(() => loadConfig({ ...COMPLETE_ENV, AGENT_ID: "1e2" })).toThrow(
      /AGENT_ID/
    );
  });

  it("rejects AGENT_ID as a hex string", () => {
    expect(() => loadConfig({ ...COMPLETE_ENV, AGENT_ID: "0x10" })).toThrow(
      /AGENT_ID/
    );
  });

  it("rejects a non-integer AGENT_ID", () => {
    expect(() => loadConfig({ ...COMPLETE_ENV, AGENT_ID: "1.5" })).toThrow(
      /AGENT_ID/
    );
  });

  it("accepts an AGENT_ID larger than Number.MAX_SAFE_INTEGER", () => {
    const big = "9007199254740993";
    const cfg = loadConfig({ ...COMPLETE_ENV, AGENT_ID: big });
    expect(cfg.agentId).toBe(BigInt(big));
  });
});
