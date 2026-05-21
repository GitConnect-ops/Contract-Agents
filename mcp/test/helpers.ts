import { spawn, type ChildProcess } from "node:child_process";
import { execFileSync } from "node:child_process";
import { homedir } from "node:os";
import { join } from "node:path";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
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

// Ensure Foundry (anvil, forge) is on PATH for child processes.
// Foundry installs to ~/.foundry/bin but is not always on the default PATH.
const foundryBin = join(homedir(), ".foundry", "bin");
if (existsSync(foundryBin) && !(process.env.PATH ?? "").includes(foundryBin)) {
  const sep = process.platform === "win32" ? ";" : ":";
  process.env.PATH = `${process.env.PATH ?? ""}${sep}${foundryBin}`;
}

// On Windows, spawn/execFileSync need the explicit .exe name (PATHEXT
// resolution is only applied when shell:true). Resolve binary names once.
const isWin = process.platform === "win32";
const ANVIL_BIN = isWin ? "anvil.exe" : "anvil";
const FORGE_BIN = isWin ? "forge.exe" : "forge";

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
  const proc = spawn(ANVIL_BIN, ["--silent"], { stdio: "ignore" });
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
  const contractsDir = fileURLToPath(new URL("../../contracts", import.meta.url));
  const run = (args: string[]) =>
    execFileSync(FORGE_BIN, args, { cwd: contractsDir, encoding: "utf8" });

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
  return 1n;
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
  return 1n;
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
