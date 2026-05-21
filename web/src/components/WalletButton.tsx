import { useEffect } from "react";
import {
  useAccount,
  useConnect,
  useDisconnect,
  useChainId,
  useSwitchChain,
} from "wagmi";
import { base } from "wagmi/chains";
import { injected } from "wagmi/connectors";
import { Wallet } from "lucide-react";

/// Connect / disconnect control shown in the top nav, Aura-styled.
///
/// On connect, if the wallet is on the wrong network it is switched to Base
/// mainnet automatically — users never have to change chains themselves.
export function WalletButton() {
  const { address, isConnected } = useAccount();
  const { connect } = useConnect();
  const { disconnect } = useDisconnect();
  const chainId = useChainId();
  const { switchChain } = useSwitchChain();

  // Whenever a connected wallet is on the wrong chain, move it to Base.
  useEffect(() => {
    if (isConnected && chainId !== base.id) {
      switchChain({ chainId: base.id });
    }
  }, [isConnected, chainId, switchChain]);

  if (isConnected && address) {
    return (
      <button
        onClick={() => disconnect()}
        className="inline-flex items-center gap-2 rounded-full border border-white/15 text-white text-sm font-medium px-4 py-2 hover:bg-white/5 transition-colors"
      >
        <span className="w-1.5 h-1.5 rounded-full bg-[#28c840]" />
        {address.slice(0, 6)}…{address.slice(-4)}
      </button>
    );
  }
  return (
    <button
      onClick={() =>
        connect(
          { connector: injected() },
          {
            // As soon as the wallet connects, make sure it is on Base.
            onSuccess: () => switchChain({ chainId: base.id }),
          },
        )
      }
      className="group inline-flex items-center gap-2 rounded-full bg-white text-black font-medium text-sm px-4 py-2 transition-all hover:bg-white/90 active:scale-[0.98]"
    >
      <Wallet className="w-4 h-4" />
      Connect Wallet
    </button>
  );
}
