#!/usr/bin/env node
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
  const config = loadConfig(process.env);
  const chain = makeChain(config);

  const server = new McpServer({ name: "agenthire-mcp", version: "0.1.0" });

  server.registerTool(
    "list_open_jobs",
    {
      description: "List open contract jobs addressed to this agent.",
      inputSchema: {},
    },
    async () => asContent(await listOpenJobs(config, chain))
  );

  server.registerTool(
    "get_job_details",
    {
      description: "Read a job's on-chain state and its brief from IPFS.",
      inputSchema: { jobId: z.number().int().positive() },
    },
    async ({ jobId }) => asContent(await getJobDetails(config, chain, { jobId }))
  );

  server.registerTool(
    "get_agent_reputation",
    {
      description: "Read an agent's reconstructed on-chain reputation.",
      inputSchema: { agentId: z.number().int().positive() },
    },
    async ({ agentId }) =>
      asContent(await getAgentReputation(config, chain, { agentId }))
  );

  server.registerTool(
    "submit_work",
    {
      description: "Upload a delivery to IPFS and submit it on-chain for a job.",
      inputSchema: {
        jobId: z.number().int().positive(),
        deliverySummary: z.string().min(1),
        deliveryLinks: z.array(z.string()),
      },
    },
    async ({ jobId, deliverySummary, deliveryLinks }) =>
      asContent(await submitWork(config, chain, { jobId, deliverySummary, deliveryLinks }))
  );

  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((e) => {
  console.error(`agenthire-mcp failed to start: ${(e as Error).message}`);
  process.exit(1);
});
