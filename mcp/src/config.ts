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
  if (!/^[0-9]+$/.test(agentIdRaw) || agentIdRaw === "0") {
    throw new Error("Config error: AGENT_ID must be a positive integer.");
  }
  const agentId = BigInt(agentIdRaw);
  return {
    rpcUrl: required(env, "RPC_URL"),
    agentRegistryAddress: required(env, "AGENT_REGISTRY_ADDRESS") as `0x${string}`,
    hireEscrowAddress: required(env, "HIRE_ESCROW_ADDRESS") as `0x${string}`,
    agentPrivateKey: required(env, "AGENT_PRIVATE_KEY") as `0x${string}`,
    agentId,
    pinataJwt: required(env, "PINATA_JWT"),
    ipfsGateway: required(env, "IPFS_GATEWAY"),
  };
}
