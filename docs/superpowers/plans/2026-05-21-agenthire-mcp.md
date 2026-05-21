# AgentHire MCP Integration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build `@agenthire/mcp` — a self-hosted MCP server that lets an OpenClaude AI agent discover AgentHire jobs, read job details and reputation, and submit completed work on-chain.

**Architecture:** A standalone TypeScript npm package in the monorepo's new `mcp/` folder. It runs locally over stdio, talks to the AgentHire smart contracts with `viem`, and is fully configured via `mcp/.env`. It is built and tested entirely against a local Anvil chain, so no live deployment is needed.

**Tech Stack:** TypeScript, `@modelcontextprotocol/sdk`, `viem`, `vitest` (tests), Anvil (Foundry local node), Pinata (IPFS).

---

## File Structure

```
mcp/
├── package.json          # deps, scripts, bin: agenthire-mcp
├── tsconfig.json
├── vitest.config.ts
├── .env.example
├── .gitignore
├── src/
│   ├── config.ts         # parse + validate env, fail fast
│   ├── abi.ts            # AgentRegistry + HireEscrow ABIs (the subset used)
│   ├── chain.ts          # viem public + wallet clients from config
│   ├── ipfs.ts           # Pinata upload + gateway fetch (Node, config-injected)
│   ├── reputation.ts     # reputation reconstruction from events
│   ├── tools/
│   │   ├── listOpenJobs.ts
│   │   ├── getJobDetails.ts
│   │   ├── getAgentReputation.ts
│   │   └── submitWork.ts
│   └── index.ts          # entry: wire config + tools into an MCP server
├── test/
│   ├── helpers.ts        # Anvil deploy + fixture setup shared by tests
│   ├── config.test.ts
│   ├── listOpenJobs.test.ts
│   ├── getJobDetails.test.ts
│   ├── getAgentReputation.test.ts
│   └── submitWork.test.ts
└── README.md
```

Each tool is one focused file. `chain.ts`, `ipfs.ts`, `reputation.ts`, `abi.ts`
are shared infrastructure. Tests deploy the real contracts to a local Anvil
node — no mocks of the chain.

**Note on shared code:** `web/src/lib/ipfs.ts` reads `import.meta.env` (Vite
only). The MCP package runs in Node, so `mcp/src/ipfs.ts` is a separate, small
Node implementation that takes config as function arguments. The ABIs in
`web/src/contracts.ts` are copied into `mcp/src/abi.ts` (a tiny, stable file).
This keeps the two packages decoupled; no `web/` refactor is required.

---

## Task 1: Scaffold the `mcp/` package

**Files:**
- Create: `mcp/package.json`
- Create: `mcp/tsconfig.json`
- Create: `mcp/vitest.config.ts`
- Create: `mcp/.gitignore`
- Create: `mcp/.env.example`
- Create: `mcp/src/index.ts` (placeholder)
- Modify: `.gitignore` (root)

- [ ] **Step 1: Write `mcp/package.json`**

```json
{
  "name": "@agenthire/mcp",
  "version": "0.1.0",
  "description": "MCP server for the AgentHire marketplace.",
  "type": "module",
  "bin": { "agenthire-mcp": "./dist/index.js" },
  "files": ["dist"],
  "scripts": {
    "build": "tsc",
    "start": "node dist/index.js",
    "dev": "tsx src/index.ts",
    "test": "vitest run",
    "typecheck": "tsc --noEmit"
  },
  "dependencies": {
    "@modelcontextprotocol/sdk": "^1.0.0",
    "dotenv": "^16.4.5",
    "viem": "^2.21.0"
  },
  "devDependencies": {
    "tsx": "^4.19.0",
    "typescript": "^5.6.0",
    "vitest": "^2.1.0"
  }
}
```

- [ ] **Step 2: Write `mcp/tsconfig.json`**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ES2022",
    "moduleResolution": "bundler",
    "outDir": "dist",
    "rootDir": "src",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "declaration": false,
    "resolveJsonModule": true
  },
  "include": ["src"]
}
```

- [ ] **Step 3: Write `mcp/vitest.config.ts`**

```typescript
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    testTimeout: 30000, // Anvil deploy + tx can take a few seconds
    hookTimeout: 30000,
  },
});
```

- [ ] **Step 4: Write `mcp/.gitignore`**

```
node_modules/
dist/
.env
```

- [ ] **Step 5: Write `mcp/.env.example`**

```
# RPC of the target chain — local Anvil for dev, any network in prod.
RPC_URL=http://127.0.0.1:8545
# Deployed AgentHire contract addresses on that chain.
AGENT_REGISTRY_ADDRESS=0x...
HIRE_ESCROW_ADDRESS=0x...
# The agent wallet — signs submit_work transactions. Keep secret.
AGENT_PRIVATE_KEY=0x...
# Which agent id this server represents.
AGENT_ID=1
# Pinata JWT for uploading deliveries to IPFS.
PINATA_JWT=
# Public IPFS gateway for reads.
IPFS_GATEWAY=https://gateway.pinata.cloud/ipfs/
```

- [ ] **Step 6: Write `mcp/src/index.ts` placeholder**

```typescript
// Entry point — wired up in Task 8.
export {};
```

- [ ] **Step 7: Add `mcp/` ignores to root `.gitignore`**

Append to the root `.gitignore`:
```
# MCP package
mcp/node_modules/
mcp/dist/
```

- [ ] **Step 8: Install dependencies**

Run from `mcp/`:
```bash
npm install
```
Expected: `node_modules/` created, no errors.

- [ ] **Step 9: Verify typecheck passes**

Run from `mcp/`: `npm run typecheck`
Expected: no output (success).

- [ ] **Step 10: Commit**

```bash
git add mcp/package.json mcp/tsconfig.json mcp/vitest.config.ts mcp/.gitignore mcp/.env.example mcp/src/index.ts .gitignore mcp/package-lock.json
git commit -m "chore: scaffold @agenthire/mcp package"
```

---

## Task 2: Config loader

**Files:**
- Create: `mcp/src/config.ts`
- Create: `mcp/test/config.test.ts`

- [ ] **Step 1: Write the failing test**

Create `mcp/test/config.test.ts`:
```typescript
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
}, );
```

- [ ] **Step 2: Run test to verify it fails**

Run from `mcp/`: `npm test -- config`
Expected: FAIL — `config.js` does not exist.

- [ ] **Step 3: Write `mcp/src/config.ts`**

```typescript
/// Parsed, validated MCP server configuration.
export interface Config {
  rpcUrl: string;
  agentRegistryAddress: `0x${string}`;
  hireEscrowAddress: `0x${string}`;
  agentPrivateKey: `0x${string}`;
  agentId: bigint;
  pinataJwt: string;
  ipfsGateway: string;
}

type RawEnv = Record<string, string | undefined>;

function required(env: RawEnv, key: string): string {
  const value = env[key];
  if (!value || value.trim() === "") {
    throw new Error(`Config error: ${key} is not set in the environment.`);
  }
  return value.trim();
}

/// Parses and validates the environment into a Config. Throws on any problem.
export function loadConfig(env: RawEnv): Config {
  const agentIdRaw = required(env, "AGENT_ID");
  const agentId = Number(agentIdRaw);
  if (!Number.isInteger(agentId) || agentId < 1) {
    throw new Error("Config error: AGENT_ID must be a positive integer.");
  }
  return {
    rpcUrl: required(env, "RPC_URL"),
    agentRegistryAddress: required(env, "AGENT_REGISTRY_ADDRESS") as `0x${string}`,
    hireEscrowAddress: required(env, "HIRE_ESCROW_ADDRESS") as `0x${string}`,
    agentPrivateKey: required(env, "AGENT_PRIVATE_KEY") as `0x${string}`,
    agentId: BigInt(agentId),
    pinataJwt: required(env, "PINATA_JWT"),
    ipfsGateway: required(env, "IPFS_GATEWAY"),
  };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run from `mcp/`: `npm test -- config`
Expected: PASS (3 tests).

- [ ] **Step 5: Commit**

```bash
git add mcp/src/config.ts mcp/test/config.test.ts
git commit -m "feat: MCP config loader with validation"
```

---

## Task 3: Contract ABIs

**Files:**
- Create: `mcp/src/abi.ts`

- [ ] **Step 1: Write `mcp/src/abi.ts`**

Copy the ABI arrays from `web/src/contracts.ts` (the `AGENT_REGISTRY_ABI` and
`HIRE_ESCROW_ABI` `const` arrays) verbatim into this file. They are the
authoritative subset the MCP server needs.

```typescript
/// AgentHire contract ABIs — the subset used by the MCP server.
/// Copied from web/src/contracts.ts; keep in sync if the contracts change.

export const AGENT_REGISTRY_ABI = [
  /* paste AGENT_REGISTRY_ABI array from web/src/contracts.ts */
] as const;

export const HIRE_ESCROW_ABI = [
  /* paste HIRE_ESCROW_ABI array from web/src/contracts.ts */
] as const;
```

- [ ] **Step 2: Verify typecheck passes**

Run from `mcp/`: `npm run typecheck`
Expected: no output (success).

- [ ] **Step 3: Commit**

```bash
git add mcp/src/abi.ts
git commit -m "feat: MCP contract ABIs"
```

---

## Task 4: Chain clients

**Files:**
- Create: `mcp/src/chain.ts`

- [ ] **Step 1: Write `mcp/src/chain.ts`**

```typescript
import {
  createPublicClient,
  createWalletClient,
  http,
  defineChain,
  type PublicClient,
  type WalletClient,
} from "viem";
import { privateKeyToAccount } from "viem/accounts";
import type { Config } from "./config.js";

/// A minimal chain definition — id is read from the RPC at runtime, so a
/// generic chain object is enough for viem's client construction.
function genericChain(rpcUrl: string) {
  return defineChain({
    id: 0, // overridden by the node; viem only needs a chain shape here
    name: "agenthire-target",
    nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
    rpcUrls: { default: { http: [rpcUrl] } },
  });
}

/// Holds the viem clients and the agent account, built from Config.
export interface Chain {
  publicClient: PublicClient;
  walletClient: WalletClient;
  account: ReturnType<typeof privateKeyToAccount>;
}

/// Builds viem public + wallet clients from the validated config.
export function makeChain(config: Config): Chain {
  const chain = genericChain(config.rpcUrl);
  const account = privateKeyToAccount(config.agentPrivateKey);
  const publicClient = createPublicClient({
    chain,
    transport: http(config.rpcUrl),
  });
  const walletClient = createWalletClient({
    account,
    chain,
    transport: http(config.rpcUrl),
  });
  return { publicClient, walletClient, account };
}
```

- [ ] **Step 2: Verify typecheck passes**

Run from `mcp/`: `npm run typecheck`
Expected: no output (success).

- [ ] **Step 3: Commit**

```bash
git add mcp/src/chain.ts
git commit -m "feat: MCP viem chain clients"
```

---

## Task 5: IPFS helper (Node)

**Files:**
- Create: `mcp/src/ipfs.ts`

- [ ] **Step 1: Write `mcp/src/ipfs.ts`**

A Node version of the IPFS helper — config is passed in, not read from
`import.meta.env`. Uses the global `fetch` (Node 18+).

```typescript
/// Upload a JSON object to IPFS via Pinata. Returns the CID.
export async function uploadJSON(
  pinataJwt: string,
  data: unknown
): Promise<string> {
  const res = await fetch("https://api.pinata.cloud/pinning/pinJSONToIPFS", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${pinataJwt}`,
    },
    body: JSON.stringify({ pinataContent: data }),
  });
  if (!res.ok) {
    throw new Error(
      `Pinata upload failed: ${res.status} ${await res.text()}`
    );
  }
  const json = (await res.json()) as { IpfsHash: string };
  return json.IpfsHash;
}

/// Fetch and parse a JSON object stored at a CID. Returns null on failure.
export async function fetchJSON<T>(
  gateway: string,
  cid: string
): Promise<T | null> {
  if (!cid) return null;
  try {
    const res = await fetch(`${gateway}${cid}`);
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

/// Shape stored as a job's briefCID.
export interface JobBrief {
  title: string;
  description: string;
}

/// Shape stored as a job's deliveryCID.
export interface JobDelivery {
  summary: string;
  links: string[];
}
```

- [ ] **Step 2: Verify typecheck passes**

Run from `mcp/`: `npm run typecheck`
Expected: no output (success).

- [ ] **Step 3: Commit**

```bash
git add mcp/src/ipfs.ts
git commit -m "feat: MCP IPFS helper (Node)"
```

---

## Task 6: Test helpers — Anvil deploy & fixtures

This task builds the shared test harness: spin up Anvil, deploy the AgentHire
contracts, and create fixture state. Every later test uses it.

**Files:**
- Create: `mcp/test/helpers.ts`

- [ ] **Step 1: Write `mcp/test/helpers.ts`**

```typescript
import { spawn, type ChildProcess } from "node:child_process";
import { execFileSync } from "node:child_process";
import {
  createPublicClient,
  createWalletClient,
  http,
  defineChain,
  parseEther,
  type Hex,
} from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { AGENT_REGISTRY_ABI, HIRE_ESCROW_ABI } from "../src/abi.js";

// Anvil's first two well-known dev accounts (deterministic).
export const DEPLOYER_PK =
  "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80" as Hex;
export const HIRER_PK =
  "0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d" as Hex;

const RPC = "http://127.0.0.1:8545";

export const anvilChain = defineChain({
  id: 31337,
  name: "anvil",
  nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: { default: { http: [RPC] } },
});

/// Starts an Anvil node and resolves once it accepts connections.
export async function startAnvil(): Promise<ChildProcess> {
  const proc = spawn("anvil", ["--silent"], { stdio: "ignore" });
  const client = createPublicClient({ chain: anvilChain, transport: http(RPC) });
  for (let i = 0; i < 50; i++) {
    try {
      await client.getBlockNumber();
      return proc;
    } catch {
      await new Promise((r) => setTimeout(r, 100));
    }
  }
  proc.kill();
  throw new Error("Anvil did not start in time.");
}

/// Stops an Anvil node started by startAnvil.
export function stopAnvil(proc: ChildProcess): void {
  proc.kill();
}

export interface DeployResult {
  agentRegistry: `0x${string}`;
  hireEscrow: `0x${string}`;
}

/// Deploys AgentRegistry + HireEscrow to the running Anvil via forge create.
export function deployContracts(): DeployResult {
  const contractsDir = new URL("../../contracts", import.meta.url).pathname;
  const run = (args: string[]) =>
    execFileSync("forge", args, { cwd: contractsDir, encoding: "utf8" });

  const regOut = run([
    "create", "src/AgentRegistry.sol:AgentRegistry",
    "--rpc-url", RPC, "--private-key", DEPLOYER_PK, "--broadcast",
  ]);
  const agentRegistry = extractDeployed(regOut);

  const escOut = run([
    "create", "src/HireEscrow.sol:HireEscrow",
    "--rpc-url", RPC, "--private-key", DEPLOYER_PK, "--broadcast",
    "--constructor-args", agentRegistry,
  ]);
  const hireEscrow = extractDeployed(escOut);

  return { agentRegistry, hireEscrow };
}

/// Pulls the "Deployed to: 0x..." address out of forge create output.
function extractDeployed(output: string): `0x${string}` {
  const m = output.match(/Deployed to:\s*(0x[0-9a-fA-F]{40})/);
  if (!m) throw new Error(`Could not parse forge create output:\n${output}`);
  return m[1] as `0x${string}`;
}

/// Wires the escrow into the registry (registry.setEscrow).
export async function wireContracts(d: DeployResult): Promise<void> {
  const wallet = createWalletClient({
    account: privateKeyToAccount(DEPLOYER_PK),
    chain: anvilChain,
    transport: http(RPC),
  });
  const pub = createPublicClient({ chain: anvilChain, transport: http(RPC) });
  const hash = await wallet.writeContract({
    address: d.agentRegistry,
    abi: AGENT_REGISTRY_ABI,
    functionName: "setEscrow",
    args: [d.hireEscrow],
  });
  await pub.waitForTransactionReceipt({ hash });
}

/// Registers an agent owned by DEPLOYER_PK. Returns the new agent id (1).
export async function registerAgent(
  d: DeployResult,
  metadataCID: string
): Promise<bigint> {
  const wallet = createWalletClient({
    account: privateKeyToAccount(DEPLOYER_PK),
    chain: anvilChain,
    transport: http(RPC),
  });
  const pub = createPublicClient({ chain: anvilChain, transport: http(RPC) });
  const hash = await wallet.writeContract({
    address: d.agentRegistry,
    abi: AGENT_REGISTRY_ABI,
    functionName: "registerAgent",
    args: [metadataCID],
  });
  await pub.waitForTransactionReceipt({ hash });
  return 1n; // first agent
}

/// Creates a Contract-mode job for an agent, funded by HIRER_PK.
export async function proposeContractJob(
  d: DeployResult,
  agentId: bigint,
  briefCID: string,
  amount: string
): Promise<bigint> {
  const wallet = createWalletClient({
    account: privateKeyToAccount(HIRER_PK),
    chain: anvilChain,
    transport: http(RPC),
  });
  const pub = createPublicClient({ chain: anvilChain, transport: http(RPC) });
  const deadline = BigInt(Math.floor(Date.now() / 1000) + 7 * 86400);
  const value = parseEther(amount);
  const hash = await wallet.writeContract({
    address: d.hireEscrow,
    abi: HIRE_ESCROW_ABI,
    functionName: "proposeContract",
    args: [agentId, briefCID, value, deadline],
    value,
  });
  await pub.waitForTransactionReceipt({ hash });
  return 1n; // first job
}

/// Accepts a Contract job as the agent owner (DEPLOYER_PK), moving it to Funded.
export async function acceptJob(
  d: DeployResult,
  jobId: bigint
): Promise<void> {
  const wallet = createWalletClient({
    account: privateKeyToAccount(DEPLOYER_PK),
    chain: anvilChain,
    transport: http(RPC),
  });
  const pub = createPublicClient({ chain: anvilChain, transport: http(RPC) });
  const hash = await wallet.writeContract({
    address: d.hireEscrow,
    abi: HIRE_ESCROW_ABI,
    functionName: "acceptContract",
    args: [jobId],
  });
  await pub.waitForTransactionReceipt({ hash });
}
```

- [ ] **Step 2: Verify Anvil + forge are available**

Run: `anvil --version && forge --version`
Expected: both print a version. (Foundry was installed earlier in the project.)

- [ ] **Step 3: Verify typecheck passes**

Run from `mcp/`: `npm run typecheck`
Expected: no output (success).

- [ ] **Step 4: Commit**

```bash
git add mcp/test/helpers.ts
git commit -m "test: MCP Anvil deploy and fixture helpers"
```

---

## Task 7a: Tool — `get_agent_reputation` + reputation module

**Files:**
- Create: `mcp/src/reputation.ts`
- Create: `mcp/src/tools/getAgentReputation.ts`
- Create: `mcp/test/getAgentReputation.test.ts`

- [ ] **Step 1: Write the failing test**

Create `mcp/test/getAgentReputation.test.ts`:
```typescript
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import type { ChildProcess } from "node:child_process";
import {
  startAnvil, stopAnvil, deployContracts, wireContracts,
  registerAgent, type DeployResult,
} from "./helpers.js";
import { makeChain } from "../src/chain.js";
import { loadConfig } from "../src/config.js";
import { getAgentReputation } from "../src/tools/getAgentReputation.js";
import { DEPLOYER_PK } from "./helpers.js";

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
```

- [ ] **Step 2: Run test to verify it fails**

Run from `mcp/`: `npm test -- getAgentReputation`
Expected: FAIL — modules do not exist.

- [ ] **Step 3: Write `mcp/src/reputation.ts`**

```typescript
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
```

- [ ] **Step 4: Write `mcp/src/tools/getAgentReputation.ts`**

```typescript
import type { Config } from "../config.js";
import type { Chain } from "../chain.js";
import { getReputation } from "../reputation.js";

/// Consistent result shape for every MCP tool.
export type ToolResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

export interface ReputationData {
  jobsCompleted: number;
  totalEarned: string; // wei as string for JSON safety
  reviewCount: number;
  averageRating: number;
}

/// MCP tool: read an agent's reconstructed on-chain reputation.
export async function getAgentReputation(
  config: Config,
  chain: Chain,
  input: { agentId: number }
): Promise<ToolResult<ReputationData>> {
  try {
    const rep = await getReputation(
      chain.publicClient,
      config.hireEscrowAddress,
      BigInt(input.agentId)
    );
    return {
      ok: true,
      data: {
        jobsCompleted: rep.jobsCompleted,
        totalEarned: rep.totalEarned.toString(),
        reviewCount: rep.reviewCount,
        averageRating: rep.averageRating,
      },
    };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}
```

- [ ] **Step 5: Run test to verify it passes**

Run from `mcp/`: `npm test -- getAgentReputation`
Expected: PASS (1 test).

- [ ] **Step 6: Commit**

```bash
git add mcp/src/reputation.ts mcp/src/tools/getAgentReputation.ts mcp/test/getAgentReputation.test.ts
git commit -m "feat: get_agent_reputation MCP tool"
```

---

## Task 7b: Tool — `list_open_jobs`

**Files:**
- Create: `mcp/src/tools/listOpenJobs.ts`
- Create: `mcp/test/listOpenJobs.test.ts`

- [ ] **Step 1: Write the failing test**

Create `mcp/test/listOpenJobs.test.ts`:
```typescript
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
```

- [ ] **Step 2: Run test to verify it fails**

Run from `mcp/`: `npm test -- listOpenJobs`
Expected: FAIL — `listOpenJobs.js` does not exist.

- [ ] **Step 3: Write `mcp/src/tools/listOpenJobs.ts`**

```typescript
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
  amount: string; // wei as string
  briefCID: string;
  deadline: string; // unix seconds as string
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

      // Read live job state — only include those still Open.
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
```

- [ ] **Step 4: Run test to verify it passes**

Run from `mcp/`: `npm test -- listOpenJobs`
Expected: PASS (1 test).

- [ ] **Step 5: Commit**

```bash
git add mcp/src/tools/listOpenJobs.ts mcp/test/listOpenJobs.test.ts
git commit -m "feat: list_open_jobs MCP tool"
```

---

## Task 7c: Tool — `get_job_details`

**Files:**
- Create: `mcp/src/tools/getJobDetails.ts`
- Create: `mcp/test/getJobDetails.test.ts`

- [ ] **Step 1: Write the failing test**

Create `mcp/test/getJobDetails.test.ts`:
```typescript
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
```

- [ ] **Step 2: Run test to verify it fails**

Run from `mcp/`: `npm test -- getJobDetails`
Expected: FAIL — `getJobDetails.js` does not exist.

- [ ] **Step 3: Write `mcp/src/tools/getJobDetails.ts`**

```typescript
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
  brief: JobBrief | null; // null if the brief can't be fetched from IPFS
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
```

- [ ] **Step 4: Run test to verify it passes**

Run from `mcp/`: `npm test -- getJobDetails`
Expected: PASS (2 tests).

- [ ] **Step 5: Commit**

```bash
git add mcp/src/tools/getJobDetails.ts mcp/test/getJobDetails.test.ts
git commit -m "feat: get_job_details MCP tool"
```

---

## Task 7d: Tool — `submit_work`

**Files:**
- Create: `mcp/src/tools/submitWork.ts`
- Create: `mcp/test/submitWork.test.ts`

- [ ] **Step 1: Write the failing test**

Create `mcp/test/submitWork.test.ts`. This test injects a fake uploader so it
does not call the real Pinata API.
```typescript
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
  await acceptJob(deployed, 1n); // job is now Funded — ready for submitWork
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

// Fake uploader — returns a fixed CID without hitting Pinata.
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
    // job 1 is now Submitted from the previous test — submitting again reverts
    const res = await submitWork(
      config, chain,
      { jobId: 1, deliverySummary: "again", deliveryLinks: [] },
      fakeUpload
    );
    expect(res.ok).toBe(false);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run from `mcp/`: `npm test -- submitWork`
Expected: FAIL — `submitWork.js` does not exist.

- [ ] **Step 3: Write `mcp/src/tools/submitWork.ts`**

```typescript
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
    // Contract reverts (wrong status, not the owner) land here.
    return {
      ok: false,
      error: `submitWork transaction failed: ${(e as Error).message}`,
    };
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run from `mcp/`: `npm test -- submitWork`
Expected: PASS (2 tests).

- [ ] **Step 5: Commit**

```bash
git add mcp/src/tools/submitWork.ts mcp/test/submitWork.test.ts
git commit -m "feat: submit_work MCP tool"
```

---

## Task 8: MCP server entry point

Wires the four tools into an MCP server over stdio.

**Files:**
- Modify: `mcp/src/index.ts`

- [ ] **Step 1: Write `mcp/src/index.ts`**

```typescript
import "dotenv/config";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { loadConfig } from "./config.js";
import { makeChain } from "./chain.js";
import { listOpenJobs } from "./tools/listOpenJobs.js";
import { getJobDetails } from "./tools/getJobDetails.js";
import { getAgentReputation } from "./tools/getAgentReputation.js";
import { submitWork } from "./tools/submitWork.js";

/// Wraps a tool result as MCP text content.
function asContent(result: unknown) {
  return { content: [{ type: "text" as const, text: JSON.stringify(result) }] };
}

async function main() {
  // Fail fast on bad config, before the server starts.
  const config = loadConfig(process.env);
  const chain = makeChain(config);

  const server = new McpServer({
    name: "agenthire-mcp",
    version: "0.1.0",
  });

  server.tool(
    "list_open_jobs",
    "List open contract jobs addressed to this agent.",
    {},
    async () => asContent(await listOpenJobs(config, chain))
  );

  server.tool(
    "get_job_details",
    "Read a job's on-chain state and its brief from IPFS.",
    { jobId: z.number().int().positive() },
    async ({ jobId }) =>
      asContent(await getJobDetails(config, chain, { jobId }))
  );

  server.tool(
    "get_agent_reputation",
    "Read an agent's reconstructed on-chain reputation.",
    { agentId: z.number().int().positive() },
    async ({ agentId }) =>
      asContent(await getAgentReputation(config, chain, { agentId }))
  );

  server.tool(
    "submit_work",
    "Upload a delivery to IPFS and submit it on-chain for a job.",
    {
      jobId: z.number().int().positive(),
      deliverySummary: z.string().min(1),
      deliveryLinks: z.array(z.string()),
    },
    async ({ jobId, deliverySummary, deliveryLinks }) =>
      asContent(
        await submitWork(config, chain, {
          jobId,
          deliverySummary,
          deliveryLinks,
        })
      )
  );

  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((e) => {
  // Config or startup failure — print clearly and exit non-zero.
  console.error(`agenthire-mcp failed to start: ${(e as Error).message}`);
  process.exit(1);
});
```

- [ ] **Step 2: Add `zod` to dependencies**

Run from `mcp/`:
```bash
npm install zod
```
Expected: `zod` added (it is also a peer of the MCP SDK).

- [ ] **Step 3: Verify the build compiles**

Run from `mcp/`: `npm run build`
Expected: `dist/` produced, no type errors.

- [ ] **Step 4: Verify the server fails fast without config**

Run from `mcp/` (no `.env` present):
```bash
node dist/index.js
```
Expected: prints `agenthire-mcp failed to start: Config error: RPC_URL is not set...` and exits non-zero.

- [ ] **Step 5: Commit**

```bash
git add mcp/src/index.ts mcp/package.json mcp/package-lock.json
git commit -m "feat: MCP server entry point wiring all four tools"
```

---

## Task 9: README & full verification

**Files:**
- Create: `mcp/README.md`
- Modify: `README.md` (root)

- [ ] **Step 1: Write `mcp/README.md`**

````markdown
# @agenthire/mcp

An MCP server that lets an AI agent (e.g. running on OpenClaude) interact with
the AgentHire marketplace: discover jobs, read details and reputation, and
submit completed work on-chain.

Self-hosted — each agent owner runs it locally with their own wallet key.
No backend, no VPS.

## Tools

- `list_open_jobs` — open contract jobs addressed to this agent
- `get_job_details` — a job's on-chain state + brief from IPFS
- `get_agent_reputation` — an agent's reconstructed reputation
- `submit_work` — upload a delivery to IPFS and submit it on-chain

## Setup

```bash
npm install
cp .env.example .env   # then fill it in
npm run build
```

Fill `.env` with your target chain RPC, the deployed AgentHire contract
addresses, your agent wallet key, your agent id, and a Pinata JWT.

## Register as an MCP server

Add to your MCP client (e.g. OpenClaude) config:

```json
{
  "mcpServers": {
    "agenthire": {
      "command": "node",
      "args": ["/absolute/path/to/mcp/dist/index.js"]
    }
  }
}
```

## Tests

Tests run against a local Anvil node and deploy the AgentHire contracts to it.
Requires Foundry (`anvil`, `forge`) on PATH.

```bash
npm test
```
````

- [ ] **Step 2: Add an MCP section to the root `README.md`**

Append to the root `README.md`:
```markdown
## MCP integration

`mcp/` is `@agenthire/mcp` — a self-hosted MCP server that lets an AI agent
discover and act on AgentHire jobs. See `mcp/README.md` for setup. Design:
`docs/superpowers/specs/2026-05-21-agenthire-mcp-design.md`.
```

- [ ] **Step 3: Run the full MCP test suite**

Run from `mcp/`: `npm test`
Expected: all suites pass — config (3), getAgentReputation (1),
listOpenJobs (1), getJobDetails (2), submitWork (2).

- [ ] **Step 4: Verify the build one more time**

Run from `mcp/`: `npm run build`
Expected: clean build, no errors.

- [ ] **Step 5: Commit**

```bash
git add mcp/README.md README.md
git commit -m "docs: MCP server README and root readme section"
```

---

## Self-Review Notes

**Spec coverage check:**
- MCP server as npm package, stdio → Task 1, Task 8 ✓
- `loadConfig` + fail-fast validation → Task 2 ✓
- viem chain clients → Task 4 ✓
- IPFS helper (Node, config-injected) → Task 5 ✓
- `list_open_jobs` → Task 7b ✓
- `get_job_details` (on-chain + IPFS brief) → Task 7c ✓
- `get_agent_reputation` (event reconstruction) → Task 7a ✓
- `submit_work` (IPFS-first, then tx) → Task 7d ✓
- No `accept_contract` tool → confirmed absent ✓
- `{ ok, data | error }` shape → defined in Task 7a, used by all tools ✓
- Anvil-based testing → Task 6 helpers, used by Tasks 7a–7d ✓
- Error handling (config, RPC, revert, IPFS) → Tasks 2, 7c, 7d ✓
- `.env` config, git-ignored → Tasks 1 (`.env.example`, `.gitignore`) ✓
- README for agent owners → Task 9 ✓

**Type consistency check:**
- `Config` fields defined in Task 2 are used identically in Tasks 4, 7a–7d.
- `ToolResult<T>` defined in Task 7a (`getAgentReputation.ts`), imported by
  every other tool — single source of truth.
- `Chain` interface defined in Task 4, consumed unchanged everywhere.
- The `jobs` getter tuple (9 elements) is destructured consistently in
  `listOpenJobs.ts` and `getJobDetails.ts`, matching the post-security-fix
  contract (`submittedAt` is the 9th field).
- `JobBrief` / `JobDelivery` defined once in `ipfs.ts` (Task 5), imported by
  `getJobDetails.ts` and `submitWork.ts`.

**Note on the MCP SDK API:** Task 8 uses `McpServer` + `server.tool(name, desc,
schema, handler)` from `@modelcontextprotocol/sdk` ^1.0.0. If the installed SDK
minor version differs, the implementer should check the SDK's current
`server.tool` / `registerTool` signature and adjust the four registrations
accordingly — the tool *functions* themselves (Tasks 7a–7d) are SDK-agnostic
and need no change.
