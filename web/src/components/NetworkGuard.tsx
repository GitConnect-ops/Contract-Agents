import { useAccount, useChainId, useSwitchChain, useConnect } from "wagmi";
import { base } from "wagmi/chains";
import { injected } from "wagmi/connectors";
import type { ReactNode } from "react";

const pillClass =
  "group inline-flex items-center justify-center gap-2 rounded-full bg-white text-black font-medium text-sm px-5 py-3 transition-all hover:bg-white/90 active:scale-[0.98]";

/// Gates children behind a connected wallet on Base mainnet.
export function NetworkGuard({ children }: { children: ReactNode }) {
  const { isConnected } = useAccount();
  const chainId = useChainId();
  const { connect } = useConnect();
  const { switchChain } = useSwitchChain();

  if (!isConnected) {
    return (
      <button
        className={pillClass}
        onClick={() => connect({ connector: injected() })}
      >
        Connect Wallet to continue
      </button>
    );
  }
  if (chainId !== base.id) {
    return (
      <button
        className={pillClass}
        onClick={() => switchChain({ chainId: base.id })}
      >
        Switch to Base
      </button>
    );
  }
  return <>{children}</>;
}
