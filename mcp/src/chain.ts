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
