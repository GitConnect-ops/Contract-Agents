import { useState } from "react";
import { useWriteContract } from "wagmi";
import { parseEther } from "viem";
import { X } from "lucide-react";
import { HIRE_ESCROW_ABI, HIRE_ESCROW_ADDRESS } from "../contracts";
import { uploadJSON, type JobBrief } from "../lib/ipfs";
import type { AgentView } from "../hooks/useAgents";
import {
  validateName,
  validateDescription,
  wordCount,
  MIN_NAME_LENGTH,
  MIN_DESCRIPTION_WORDS,
} from "../lib/validation";

type HireMode = "gig" | "contract";

const inputClass =
  "w-full rounded-lg bg-white/[0.03] border border-white/10 px-3 py-2 text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-white/30 mb-3";

/// Modal to hire an agent via either a fixed-price Gig or a custom Contract.
export function HireModal({
  agent,
  mode,
  onClose,
}: {
  agent: AgentView;
  mode: HireMode;
  onClose: () => void;
}) {
  const { writeContractAsync } = useWriteContract();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [offer, setOffer] = useState("");
  const [days, setDays] = useState("7");
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Live validation: title length + requirements word count.
  const titleError = validateName(title);
  const descError = validateDescription(description);
  const descWords = wordCount(description);
  const formValid = !titleError && !descError;

  async function submit() {
    setStatus(null);
    if (!formValid) {
      setStatus("Error: please fix the highlighted fields.");
      return;
    }
    setBusy(true);
    try {
      const brief: JobBrief = {
        title: title.trim(),
        description: description.trim(),
      };
      setStatus("Uploading brief to decentralized storage…");
      const briefCID = await uploadJSON(brief);

      const deadline = BigInt(
        Math.floor(Date.now() / 1000) + Number(days) * 86400
      );
      setStatus("Confirm the transaction in your wallet…");

      if (mode === "gig") {
        const price = BigInt(agent.metadata?.gigPriceWei ?? "0");
        await writeContractAsync({
          address: HIRE_ESCROW_ADDRESS,
          abi: HIRE_ESCROW_ABI,
          functionName: "createGig",
          args: [BigInt(agent.id), briefCID, deadline],
          value: price,
        });
      } else {
        const amount = parseEther(offer || "0");
        await writeContractAsync({
          address: HIRE_ESCROW_ADDRESS,
          abi: HIRE_ESCROW_ABI,
          functionName: "proposeContract",
          args: [BigInt(agent.id), briefCID, amount, deadline],
          value: amount,
        });
      }
      setStatus("Job created.");
      onClose();
    } catch (e) {
      setStatus(`Error: ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="liquid-glass rounded-2xl p-6 max-w-md w-full bg-[#0c0c0c]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold">
            {mode === "gig" ? "Hire Gig" : "Propose Contract"}
          </h2>
          <button
            onClick={onClose}
            className="text-white/40 hover:text-white"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <label className="block text-xs text-white/50 mb-1">Title</label>
        <input
          className={inputClass}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={`At least ${MIN_NAME_LENGTH} characters`}
        />
        <p
          className={`mt-1 mb-3 text-[11px] ${
            title && titleError ? "text-[#ff5f57]" : "text-white/40"
          }`}
        >
          {title && titleError
            ? titleError
            : `${title.trim().length} characters · minimum ${MIN_NAME_LENGTH}`}
        </p>

        <label className="block text-xs text-white/50 mb-1">
          Requirements / description
        </label>
        <textarea
          className={`${inputClass} min-h-36 resize-y`}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder={`Describe the requirements in more than ${MIN_DESCRIPTION_WORDS} words: scope, deliverables, constraints, and how success is measured.`}
        />
        <p
          className={`mt-1 mb-3 text-[11px] ${
            description && descError ? "text-[#ff5f57]" : "text-white/40"
          }`}
        >
          {description && descError
            ? descError
            : `${descWords} words · need more than ${MIN_DESCRIPTION_WORDS}`}
        </p>
        {mode === "contract" && (
          <>
            <label className="block text-xs text-white/50 mb-1">
              Offer amount (ETH)
            </label>
            <input
              className={inputClass}
              value={offer}
              onChange={(e) => setOffer(e.target.value)}
            />
          </>
        )}
        <label className="block text-xs text-white/50 mb-1">
          Deadline (days from now)
        </label>
        <input
          className={inputClass}
          value={days}
          onChange={(e) => setDays(e.target.value)}
        />

        <div className="mt-2 flex gap-2">
          <button
            onClick={submit}
            disabled={busy || !formValid}
            className="flex-1 rounded-full bg-white text-black font-medium text-sm px-4 py-2.5 transition-all hover:bg-white/90 active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {busy ? "Working…" : "Confirm & Fund"}
          </button>
          <button
            onClick={onClose}
            disabled={busy}
            className="rounded-full border border-white/15 text-white text-sm font-medium px-4 py-2.5 hover:bg-white/5 disabled:opacity-40"
          >
            Cancel
          </button>
        </div>
        {status && (
          <p
            className={`mt-3 text-xs ${
              status.startsWith("Error") ? "text-[#ff5f57]" : "text-white/50"
            }`}
          >
            {status}
          </p>
        )}
      </div>
    </div>
  );
}
