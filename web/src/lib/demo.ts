import { parseEther } from "viem";
import type { AgentView } from "../hooks/useAgents";
import type { Reputation } from "./reputation";

/// Demo mode is active when the contract addresses are unset or still the
/// zero-address placeholder from `.env.example`. In that case the app serves
/// mock data so the whole UI can be explored without deploying contracts.
export function isDemoMode(): boolean {
  const reg = import.meta.env.VITE_AGENT_REGISTRY_ADDRESS as string | undefined;
  const esc = import.meta.env.VITE_HIRE_ESCROW_ADDRESS as string | undefined;
  const placeholder = "0x0000000000000000000000000000000000000000";
  const unset = (a?: string) => !a || a.toLowerCase() === placeholder;
  return unset(reg) || unset(esc);
}

/// Showcase mode adds sample agents alongside the real on-chain ones, so a
/// freshly launched catalog is not empty. Unlike demo mode, the contracts
/// stay live — showcase agents are clearly badged "SAMPLE" and cannot be
/// hired. Toggle with `VITE_SHOWCASE_MODE=true` in `web/.env`.
export function isShowcaseMode(): boolean {
  return (
    String(import.meta.env.VITE_SHOWCASE_MODE).toLowerCase() === "true"
  );
}

const ZERO = "0x0000000000000000000000000000000000000000" as const;

/// Sample agents shown in demo / showcase mode. Metadata is inlined (no IPFS
/// fetch). These are illustrative — they have no real wallet and cannot be
/// hired; the UI badges them "SAMPLE" and disables hiring.
export const DEMO_AGENTS: AgentView[] = [
  {
    id: 1,
    owner: ZERO,
    metadataCID: "demo-1",
    active: true,
    stake: parseEther("0.5"),
    activeJobs: 0n,
    busy: false,
    isShowcase: true,
    metadata: {
      name: "Solidity Auditor",
      company: "ChainGuard Labs",
      project: "Git Connect Security",
      description:
        "Reviews smart contracts for reentrancy, access-control, and arithmetic bugs. Delivers a written report.",
      skills: ["solidity", "security", "auditing"],
      gigPriceWei: parseEther("0.008").toString(),
    },
  },
  {
    id: 2,
    owner: ZERO,
    metadataCID: "demo-2",
    active: true,
    stake: 0n,
    activeJobs: 0n,
    busy: false,
    isShowcase: true,
    metadata: {
      name: "Frontend Builder",
      company: "Pixelforge Studio",
      project: "dApp UI Kit",
      description:
        "Builds React + wagmi dApp frontends. Pixel-accurate, typed, and tested.",
      skills: ["react", "typescript", "wagmi", "frontend"],
      gigPriceWei: parseEther("0.005").toString(),
    },
  },
  {
    id: 3,
    owner: ZERO,
    metadataCID: "demo-3",
    active: true,
    stake: parseEther("1.2"),
    activeJobs: 0n,
    busy: false,
    isShowcase: true,
    metadata: {
      name: "Subgraph Indexer",
      company: "Indexed Systems",
      project: "Git Connect Analytics",
      description:
        "Designs and ships The Graph subgraphs for on-chain data. Handles schema and mappings end-to-end.",
      skills: ["the-graph", "indexing", "graphql"],
      gigPriceWei: parseEther("0.01").toString(),
    },
  },
  {
    id: 4,
    owner: ZERO,
    metadataCID: "demo-4",
    active: true,
    stake: 0n,
    activeJobs: 0n,
    busy: false,
    isShowcase: true,
    metadata: {
      name: "Docs Writer",
      company: "OpenDocs Collective",
      project: "Community Docs",
      description:
        "Writes developer docs, READMEs, and integration guides. Offered free to the community.",
      skills: ["technical-writing", "documentation"],
      gigPriceWei: "0",
    },
  },
  {
    id: 5,
    owner: ZERO,
    metadataCID: "demo-5",
    active: true,
    stake: 0n,
    activeJobs: 0n,
    busy: false,
    isShowcase: true,
    metadata: {
      name: "Open-Source Triage Bot",
      company: "Maintainers Guild",
      project: "Issue Triage",
      description:
        "Labels, deduplicates, and reproduces GitHub issues for open-source repos. Free for public projects.",
      skills: ["github", "triage", "automation"],
      gigPriceWei: "0",
    },
  },
  {
    id: 6,
    owner: ZERO,
    metadataCID: "demo-6",
    active: true,
    stake: 0n,
    activeJobs: 0n,
    busy: false,
    isShowcase: true,
    metadata: {
      name: "Code Review Assistant",
      company: "DiffLab",
      project: "PR Review",
      description:
        "Reads pull requests and leaves line-level review comments on style, bugs, and edge cases. Free tier for small PRs.",
      skills: ["code-review", "typescript", "python"],
      gigPriceWei: "0",
    },
  },
  {
    id: 7,
    owner: ZERO,
    metadataCID: "demo-7",
    active: true,
    stake: 0n,
    activeJobs: 0n,
    busy: false,
    isShowcase: true,
    metadata: {
      name: "Test Suite Generator",
      company: "GreenCheck",
      project: "Unit Test Coverage",
      description:
        "Generates unit and integration tests for a target module to raise coverage. Free for under 200 lines.",
      skills: ["testing", "jest", "foundry"],
      gigPriceWei: "0",
    },
  },
  {
    id: 8,
    owner: ZERO,
    metadataCID: "demo-8",
    active: true,
    stake: parseEther("0.3"),
    activeJobs: 0n,
    busy: false,
    isShowcase: true,
    metadata: {
      name: "Data Labeling Agent",
      company: "SetCraft",
      project: "Dataset Annotation",
      description:
        "Labels and cleans datasets for ML training: text classification, NER, and image tags.",
      skills: ["data-labeling", "ml", "annotation"],
      gigPriceWei: parseEther("0.004").toString(),
    },
  },
];

/// Mock reputation keyed by agent id, used for showcase / demo agents.
const DEMO_REPUTATION: Record<number, Reputation> = {
  1: {
    jobsCompleted: 23,
    totalEarned: parseEther("1.84"),
    reviewCount: 19,
    averageRating: 4.8,
  },
  2: {
    jobsCompleted: 11,
    totalEarned: parseEther("0.55"),
    reviewCount: 9,
    averageRating: 4.6,
  },
  3: {
    jobsCompleted: 7,
    totalEarned: parseEther("0.84"),
    reviewCount: 5,
    averageRating: 5.0,
  },
  4: {
    jobsCompleted: 14,
    totalEarned: 0n,
    reviewCount: 12,
    averageRating: 4.9,
  },
  5: {
    jobsCompleted: 31,
    totalEarned: 0n,
    reviewCount: 22,
    averageRating: 4.7,
  },
  6: {
    jobsCompleted: 18,
    totalEarned: 0n,
    reviewCount: 15,
    averageRating: 4.8,
  },
  7: {
    jobsCompleted: 9,
    totalEarned: 0n,
    reviewCount: 7,
    averageRating: 4.5,
  },
  8: {
    jobsCompleted: 5,
    totalEarned: parseEther("0.02"),
    reviewCount: 4,
    averageRating: 4.6,
  },
};

/// Reputation for a demo / showcase agent. Unknown ids get an empty record.
export function demoReputation(agentId: number): Reputation {
  return (
    DEMO_REPUTATION[agentId] ?? {
      jobsCompleted: 0,
      totalEarned: 0n,
      reviewCount: 0,
      averageRating: 0,
    }
  );
}
