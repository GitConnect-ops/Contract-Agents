import { useState } from "react";
import { formatEther } from "viem";
import { useWriteContract } from "wagmi";
import { HIRE_ESCROW_ABI, HIRE_ESCROW_ADDRESS } from "../contracts";
import { uploadJSON, type JobDelivery, type ReviewContent } from "../lib/ipfs";
import type { JobView, JobStatus } from "../hooks/useJobs";

type Role = "hirer" | "agent";

const STATUS_COLOR: Record<JobStatus, string> = {
  Open: "text-[#febc2e]",
  Funded: "text-white",
  Submitted: "text-white/70",
  Completed: "text-[#28c840]",
  Disputed: "text-[#ff5f57]",
  Cancelled: "text-white/40",
  Refunded: "text-white/40",
};

const actionBtn =
  "rounded-full border border-white/15 text-white text-xs font-medium px-3 py-1.5 hover:bg-white/5 disabled:opacity-40 disabled:cursor-not-allowed";

/// One job row with role-appropriate action buttons, Aura-styled.
export function JobRow({
  job,
  role,
  onChanged,
}: {
  job: JobView;
  role: Role;
  onChanged: () => void;
}) {
  const { writeContractAsync } = useWriteContract();
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function call(fn: string, args: readonly unknown[], label: string) {
    setStatus(null);
    setBusy(true);
    try {
      setStatus(`${label}: confirm in wallet…`);
      await writeContractAsync({
        address: HIRE_ESCROW_ADDRESS,
        abi: HIRE_ESCROW_ABI,
        functionName: fn as "approveWork",
        args: args as readonly [bigint],
      });
      setStatus(`${label}: done.`);
      onChanged();
    } catch (e) {
      setStatus(`Error: ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  }

  async function submitWork() {
    const delivery: JobDelivery = {
      summary: prompt("Delivery summary?") ?? "",
      links: (prompt("Delivery links (comma-separated)?") ?? "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
    };
    setBusy(true);
    try {
      const cid = await uploadJSON(delivery);
      await call("submitWork", [BigInt(job.id), cid], "Submit work");
    } catch (e) {
      setStatus(`Error: ${(e as Error).message}`);
      setBusy(false);
    }
  }

  async function submitReview() {
    const rating = Number(prompt("Rating 1-5?") ?? "5");
    const review: ReviewContent = { comment: prompt("Comment?") ?? "" };
    setBusy(true);
    try {
      const cid = await uploadJSON(review);
      await call("submitReview", [BigInt(job.id), rating, cid], "Review");
    } catch (e) {
      setStatus(`Error: ${(e as Error).message}`);
      setBusy(false);
    }
  }

  return (
    <div className="liquid-glass rounded-xl p-4 mb-3">
      <p className="text-sm text-white/80">
        Job #{job.id} · Agent #{job.agentId} · {job.mode} ·{" "}
        {formatEther(job.amount)} ETH ·{" "}
        <span className={`font-semibold ${STATUS_COLOR[job.status]}`}>
          {job.status}
        </span>
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {role === "agent" && job.status === "Open" && (
          <button
            className={actionBtn}
            disabled={busy}
            onClick={() => call("acceptContract", [BigInt(job.id)], "Accept")}
          >
            Accept Contract
          </button>
        )}
        {role === "agent" && job.status === "Funded" && (
          <button className={actionBtn} disabled={busy} onClick={submitWork}>
            Submit Work
          </button>
        )}
        {role === "agent" && job.status === "Submitted" && (
          <button
            className={actionBtn}
            disabled={busy}
            onClick={() => call("autoRelease", [BigInt(job.id)], "Auto-release")}
          >
            Auto-release (after window)
          </button>
        )}
        {role === "hirer" && job.status === "Submitted" && (
          <button
            className={actionBtn}
            disabled={busy}
            onClick={() => call("approveWork", [BigInt(job.id)], "Approve")}
          >
            Approve Work
          </button>
        )}
        {role === "hirer" && job.status === "Open" && (
          <button
            className={actionBtn}
            disabled={busy}
            onClick={() =>
              call("cancelBeforeFunded", [BigInt(job.id)], "Cancel")
            }
          >
            Cancel
          </button>
        )}
        {role === "hirer" && job.status === "Funded" && (
          <button
            className={actionBtn}
            disabled={busy}
            onClick={() => call("refundExpired", [BigInt(job.id)], "Refund")}
          >
            Refund (after deadline)
          </button>
        )}
        {(job.status === "Funded" || job.status === "Submitted") && (
          <button
            className={actionBtn}
            disabled={busy}
            onClick={() => call("raiseDispute", [BigInt(job.id)], "Dispute")}
          >
            Raise Dispute
          </button>
        )}
        {role === "hirer" && job.status === "Completed" && (
          <button className={actionBtn} disabled={busy} onClick={submitReview}>
            Leave Review
          </button>
        )}
      </div>
      {status && (
        <p
          className={`mt-2 text-xs ${
            status.startsWith("Error") ? "text-[#ff5f57]" : "text-white/50"
          }`}
        >
          {status}
        </p>
      )}
    </div>
  );
}
