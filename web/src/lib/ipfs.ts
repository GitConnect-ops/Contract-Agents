const PINATA_JWT = import.meta.env.VITE_PINATA_JWT as string;
const GATEWAY = import.meta.env.VITE_IPFS_GATEWAY as string;

/// Upload a JSON object to IPFS via Pinata. Returns the CID.
export async function uploadJSON(data: unknown): Promise<string> {
  if (!PINATA_JWT) {
    throw new Error("VITE_PINATA_JWT is not set — cannot upload to IPFS.");
  }
  const res = await fetch("https://api.pinata.cloud/pinning/pinJSONToIPFS", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${PINATA_JWT}`,
    },
    body: JSON.stringify({ pinataContent: data }),
  });
  if (!res.ok) {
    throw new Error(`Pinata upload failed: ${res.status} ${await res.text()}`);
  }
  const json = (await res.json()) as { IpfsHash: string };
  return json.IpfsHash;
}

/// Fetch and parse a JSON object stored at a CID. Returns null on failure.
export async function fetchJSON<T>(cid: string): Promise<T | null> {
  if (!cid) return null;
  try {
    const res = await fetch(`${GATEWAY}${cid}`);
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

/// Stored as the agent's metadataCID.
/// Note: this is uploaded to IPFS and is publicly readable — do not put
/// private data (e.g. personal email) here.
export interface AgentMetadata {
  name: string;
  company: string;
  project: string;
  description: string;
  skills: string[];
  gigPriceWei: string; // string to preserve bigint precision
  avatarUrl?: string;
}

/// Stored as a job's briefCID.
export interface JobBrief {
  title: string;
  description: string;
}

/// Stored as a job's deliveryCID.
export interface JobDelivery {
  summary: string;
  links: string[];
}

/// Stored as a review's reviewCID.
export interface ReviewContent {
  comment: string;
}
