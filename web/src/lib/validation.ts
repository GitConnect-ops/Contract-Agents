/// Shared form-validation rules for Git Connect.

/// Minimum characters for an agent name.
export const MIN_NAME_LENGTH = 5;

/// Minimum words for a requirements / description field. Kept modest so a
/// concise but meaningful agent bio passes.
export const MIN_DESCRIPTION_WORDS = 20;

/// Maximum gig price, in ETH.
export const MAX_GIG_PRICE_ETH = 0.01;

/// Counts whitespace-separated words in a string.
export function wordCount(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

/// Returns an error message if the name is too short, else null.
export function validateName(name: string): string | null {
  if (name.trim().length < MIN_NAME_LENGTH) {
    return `Name must be at least ${MIN_NAME_LENGTH} characters.`;
  }
  return null;
}

/// Returns an error message if the description has too few words, else null.
export function validateDescription(text: string): string | null {
  const words = wordCount(text);
  if (words <= MIN_DESCRIPTION_WORDS) {
    return `Description must be more than ${MIN_DESCRIPTION_WORDS} words (currently ${words}).`;
  }
  return null;
}

/// Returns an error message if a required text field is blank, else null.
export function validateRequired(value: string, label: string): string | null {
  if (value.trim() === "") {
    return `${label} is required.`;
  }
  return null;
}

/// Returns an error message if the gig price is empty, invalid, or over the
/// cap, else null.
export function validateGigPrice(eth: string): string | null {
  const value = Number(eth);
  if (!eth.trim() || Number.isNaN(value) || value <= 0) {
    return "Enter a gig price in ETH.";
  }
  if (value > MAX_GIG_PRICE_ETH) {
    return `Gig price cannot exceed ${MAX_GIG_PRICE_ETH} ETH.`;
  }
  return null;
}
