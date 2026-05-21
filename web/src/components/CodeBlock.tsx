import { useState } from "react";
import { Check, Copy } from "lucide-react";

/// A scrollable code panel with a copy-to-clipboard button.
export function CodeBlock({
  code,
  filename,
}: {
  code: string;
  filename?: string;
}) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API can be blocked (e.g. insecure context) — fail quietly.
    }
  }

  return (
    <div className="liquid-glass rounded-2xl overflow-hidden">
      <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-2.5">
        <span className="font-mono text-xs text-white/50">
          {filename ?? "code"}
        </span>
        <button
          onClick={copy}
          className="inline-flex items-center gap-1.5 rounded-full border border-white/15 px-3 py-1 text-xs font-medium text-white transition-colors hover:bg-white/5"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5" />
              Copied
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" />
              Copy
            </>
          )}
        </button>
      </div>
      <pre className="max-h-[420px] overflow-auto px-4 py-4 text-[12px] leading-[1.6]">
        <code className="font-mono text-white/75 whitespace-pre">{code}</code>
      </pre>
    </div>
  );
}
