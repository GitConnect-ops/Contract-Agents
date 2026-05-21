/// Upload a JSON object to IPFS via Pinata. Returns the CID.
export async function uploadJSON(
  pinataJwt: string,
  data: unknown
): Promise<string> {
  const res = await fetch("https://api.pinata.cloud/pinning/pinJSONToIPFS", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${pinataJwt}`,
    },
    body: JSON.stringify({ pinataContent: data }),
  });
  if (!res.ok) {
    throw new Error(
      `Pinata upload failed: ${res.status} ${await res.text()}`
    );
  }
  const json = (await res.json()) as { IpfsHash: string };
  return json.IpfsHash;
}

/// Fetch and parse a JSON object stored at a CID. Returns null on failure.
export async function fetchJSON<T>(
  gateway: string,
  cid: string
): Promise<T | null> {
  if (!cid) return null;
  try {
    const res = await fetch(`${gateway}${cid}`);
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

/// Shape stored as a job's briefCID.
export interface JobBrief {
  title: string;
  description: string;
}

/// Shape stored as a job's deliveryCID.
export interface JobDelivery {
  summary: string;
  links: string[];
}
