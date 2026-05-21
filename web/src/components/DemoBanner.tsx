import { Info } from "lucide-react";
import { isDemoMode } from "../lib/demo";

/// Shown when contract addresses are unset — makes clear the data is mocked.
export function DemoBanner() {
  if (!isDemoMode()) return null;
  return (
    <div className="liquid-glass rounded-xl px-4 py-3 my-6 flex items-start gap-3 text-[13px] text-white/70">
      <Info className="w-4 h-4 shrink-0 mt-0.5 text-white/70" />
      <p>
        <span className="font-semibold text-white">Demo mode</span>. No
        contracts deployed. Agents and reputation shown are sample data. Deploy
        the contracts to Base and set the addresses in{" "}
        <code className="text-white/90">web/.env</code> to use live on-chain
        data.
      </p>
    </div>
  );
}
