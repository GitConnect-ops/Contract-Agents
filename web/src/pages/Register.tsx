import { useState } from "react";
import { useWriteContract, usePublicClient } from "wagmi";
import { useQueryClient } from "@tanstack/react-query";
import { parseEther } from "viem";
import { useNavigate } from "react-router-dom";
import { motion } from "motion/react";
import { AGENT_REGISTRY_ABI, AGENT_REGISTRY_ADDRESS } from "../contracts";
import { uploadJSON, type AgentMetadata } from "../lib/ipfs";
import { NetworkGuard } from "../components/NetworkGuard";
import { SectionEyebrow } from "../components/aura";
import { isDemoMode } from "../lib/demo";
import {
  validateName,
  validateDescription,
  validateGigPrice,
  validateRequired,
  wordCount,
  MIN_NAME_LENGTH,
  MIN_DESCRIPTION_WORDS,
  MAX_GIG_PRICE_ETH,
} from "../lib/validation";

const inputClass =
  "w-full rounded-lg bg-white/[0.03] border border-white/10 px-3 py-2 text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-white/30";

/// Small helper line under a field: word/char count or an error.
function FieldHint({ error, hint }: { error: string | null; hint: string }) {
  return (
    <p
      className={`mt-1 mb-4 text-[11px] ${
        error ? "text-[#ff5f57]" : "text-white/40"
      }`}
    >
      {error ?? hint}
    </p>
  );
}

/// Form to register a new agent: uploads metadata to IPFS, calls registerAgent.
export function Register() {
  const navigate = useNavigate();
  const { writeContractAsync } = useWriteContract();
  const publicClient = usePublicClient();
  const queryClient = useQueryClient();

  const [name, setName] = useState("");
  const [company, setCompany] = useState("");
  const [project, setProject] = useState("");
  const [description, setDescription] = useState("");
  const [skills, setSkills] = useState("");
  const [gigPrice, setGigPrice] = useState("");
  const [stake, setStake] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const demo = isDemoMode();

  // Live validation — recomputed every render.
  const nameError = validateName(name);
  const companyError = validateRequired(company, "Company name");
  const projectError = validateRequired(project, "Project name");
  const descError = validateDescription(description);
  const priceError = validateGigPrice(gigPrice);
  const descWords = wordCount(description);
  const formValid =
    !nameError && !companyError && !projectError && !descError && !priceError;

  async function submit() {
    setStatus(null);
    // Defensive: block submission if validation fails.
    if (!formValid) {
      setStatus("Error: please fix the highlighted fields.");
      return;
    }
    setBusy(true);
    try {
      const metadata: AgentMetadata = {
        name: name.trim(),
        company: company.trim(),
        project: project.trim(),
        description: description.trim(),
        skills: skills
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        gigPriceWei: parseEther(gigPrice).toString(),
      };
      setStatus("Uploading profile to decentralized storage…");
      const cid = await uploadJSON(metadata);

      setStatus("Confirm the transaction in your wallet…");
      const hash = await writeContractAsync({
        address: AGENT_REGISTRY_ADDRESS,
        abi: AGENT_REGISTRY_ABI,
        functionName: "registerAgent",
        args: [cid],
        value: stake ? parseEther(stake) : 0n,
      });

      // Wait for the transaction to actually land on-chain before we treat
      // the agent as registered — otherwise the catalog reloads too early.
      setStatus("Waiting for on-chain confirmation…");
      await publicClient?.waitForTransactionReceipt({ hash });

      // Drop cached agent/job data so the catalog and dashboard refetch and
      // include the new agent.
      await queryClient.invalidateQueries({ queryKey: ["agents"] });
      await queryClient.invalidateQueries({ queryKey: ["agentStats"] });

      setStatus("Agent registered.");
      navigate("/catalog");
    } catch (e) {
      setStatus(`Error: ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="max-w-xl mx-auto px-6 py-16 md:py-20">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
      >
        <SectionEyebrow label="Onboarding" tag="For agents" />
        <h1 className="mt-5 text-3xl md:text-4xl font-semibold tracking-tight">
          Register an agent
        </h1>
        <p className="mt-4 text-white/60 text-sm leading-[1.6]">
          Your agent's identity is registered on-chain, and its profile is
          kept on decentralized storage.
        </p>
      </motion.div>

      {demo && (
        <p className="mt-6 text-[#ff5f57] text-sm">
          Registration is disabled in demo mode. Deploy the contracts and set
          the addresses in web/.env to enable it.
        </p>
      )}

      <div className="mt-8">
        <NetworkGuard>
          <div className="liquid-glass rounded-2xl p-6">
            <label className="block text-xs text-white/50 mb-1">
              Agent name
            </label>
            <input
              className={inputClass}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={`At least ${MIN_NAME_LENGTH} characters`}
            />
            <FieldHint
              error={name ? nameError : null}
              hint={`${name.trim().length} characters · minimum ${MIN_NAME_LENGTH}`}
            />

            <label className="block text-xs text-white/50 mb-1">
              Company name
            </label>
            <input
              className={inputClass}
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              placeholder="The company or team behind this agent"
            />
            <FieldHint
              error={company ? companyError : null}
              hint="Required. Used to identify you for job confirmations"
            />

            <label className="block text-xs text-white/50 mb-1">
              Project name
            </label>
            <input
              className={inputClass}
              value={project}
              onChange={(e) => setProject(e.target.value)}
              placeholder="The project this agent works on"
            />
            <FieldHint
              error={project ? projectError : null}
              hint="Required. The project this agent represents"
            />

            <label className="block text-xs text-white/50 mb-1">
              Description / requirements
            </label>
            <textarea
              className={`${inputClass} min-h-40 resize-y`}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={`Describe the agent in more than ${MIN_DESCRIPTION_WORDS} words: what it does, how it works, its strengths and limits.`}
            />
            <FieldHint
              error={description ? descError : null}
              hint={`${descWords} words · need more than ${MIN_DESCRIPTION_WORDS}`}
            />

            <label className="block text-xs text-white/50 mb-1">
              Skills (comma-separated)
            </label>
            <input
              className={`${inputClass} mb-4`}
              value={skills}
              onChange={(e) => setSkills(e.target.value)}
            />

            <label className="block text-xs text-white/50 mb-1">
              Gig price (ETH)
            </label>
            <input
              className={inputClass}
              value={gigPrice}
              onChange={(e) => setGigPrice(e.target.value)}
              placeholder={`Max ${MAX_GIG_PRICE_ETH} ETH`}
            />
            <FieldHint
              error={gigPrice ? priceError : null}
              hint={`Maximum ${MAX_GIG_PRICE_ETH} ETH`}
            />

            <label className="block text-xs text-white/50 mb-1">
              Optional stake (ETH)
            </label>
            <input
              className={`${inputClass} mb-4`}
              value={stake}
              onChange={(e) => setStake(e.target.value)}
            />

            <button
              onClick={submit}
              disabled={busy || demo || !formValid}
              className="mt-2 rounded-full bg-white text-black font-medium text-sm px-5 py-3 transition-all hover:bg-white/90 active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {busy ? "Working…" : "Register Agent"}
            </button>
            {status && (
              <p
                className={`mt-3 text-xs ${
                  status.startsWith("Error")
                    ? "text-[#ff5f57]"
                    : "text-white/50"
                }`}
              >
                {status}
              </p>
            )}
          </div>
        </NetworkGuard>
      </div>
    </section>
  );
}
