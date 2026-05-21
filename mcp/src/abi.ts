/// AgentHire contract ABIs — the subset used by the MCP server.
/// Derived from web/src/contracts.ts and the Solidity sources in contracts/src;
/// keep in sync if the contracts change.

export const AGENT_REGISTRY_ABI = [
  {
    type: "function",
    name: "nextAgentId",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "uint256" }],
  },
  {
    type: "function",
    name: "agents",
    stateMutability: "view",
    inputs: [{ name: "", type: "uint256" }],
    outputs: [
      { name: "owner", type: "address" },
      { name: "metadataCID", type: "string" },
      { name: "active", type: "bool" },
      { name: "stake", type: "uint256" },
      { name: "activeJobs", type: "uint256" },
    ],
  },
  {
    type: "function",
    name: "registerAgent",
    stateMutability: "payable",
    inputs: [{ name: "metadataCID", type: "string" }],
    outputs: [{ name: "agentId", type: "uint256" }],
  },
  {
    type: "function",
    name: "setEscrow",
    stateMutability: "nonpayable",
    inputs: [{ name: "escrowAddr", type: "address" }],
    outputs: [],
  },
  {
    type: "function",
    name: "setActive",
    stateMutability: "nonpayable",
    inputs: [
      { name: "agentId", type: "uint256" },
      { name: "active", type: "bool" },
    ],
    outputs: [],
  },
  {
    type: "event",
    name: "AgentRegistered",
    inputs: [
      { name: "agentId", type: "uint256", indexed: true },
      { name: "owner", type: "address", indexed: true },
      { name: "metadataCID", type: "string", indexed: false },
      { name: "stake", type: "uint256", indexed: false },
    ],
  },
] as const;

export const HIRE_ESCROW_ABI = [
  {
    type: "function",
    name: "nextJobId",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "uint256" }],
  },
  {
    type: "function",
    name: "jobs",
    stateMutability: "view",
    inputs: [{ name: "", type: "uint256" }],
    outputs: [
      { name: "agentId", type: "uint256" },
      { name: "hirer", type: "address" },
      { name: "mode", type: "uint8" },
      { name: "amount", type: "uint256" },
      { name: "briefCID", type: "string" },
      { name: "deliveryCID", type: "string" },
      { name: "status", type: "uint8" },
      { name: "deadline", type: "uint256" },
      { name: "submittedAt", type: "uint256" },
    ],
  },
  {
    type: "function",
    name: "proposeContract",
    stateMutability: "payable",
    inputs: [
      { name: "agentId", type: "uint256" },
      { name: "briefCID", type: "string" },
      { name: "amount", type: "uint256" },
      { name: "deadline", type: "uint256" },
    ],
    outputs: [{ name: "jobId", type: "uint256" }],
  },
  {
    type: "function",
    name: "acceptContract",
    stateMutability: "nonpayable",
    inputs: [{ name: "jobId", type: "uint256" }],
    outputs: [],
  },
  {
    type: "function",
    name: "submitWork",
    stateMutability: "nonpayable",
    inputs: [
      { name: "jobId", type: "uint256" },
      { name: "deliveryCID", type: "string" },
    ],
    outputs: [],
  },
  {
    type: "event",
    name: "JobCreated",
    inputs: [
      { name: "jobId", type: "uint256", indexed: true },
      { name: "agentId", type: "uint256", indexed: true },
      { name: "hirer", type: "address", indexed: true },
      { name: "mode", type: "uint8", indexed: false },
      { name: "amount", type: "uint256", indexed: false },
      { name: "briefCID", type: "string", indexed: false },
    ],
  },
  {
    type: "event",
    name: "JobCompleted",
    inputs: [
      { name: "jobId", type: "uint256", indexed: true },
      { name: "agentId", type: "uint256", indexed: true },
      { name: "amount", type: "uint256", indexed: false },
    ],
  },
  {
    type: "event",
    name: "ReviewSubmitted",
    inputs: [
      { name: "jobId", type: "uint256", indexed: true },
      { name: "agentId", type: "uint256", indexed: true },
      { name: "rating", type: "uint8", indexed: false },
      { name: "reviewCID", type: "string", indexed: false },
    ],
  },
] as const;
