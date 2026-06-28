/**
 * Sanitize tRPC / backend error messages for display to users.
 * Never show raw machine codes. Always return human-readable text.
 */
export function sanitizeErrorMessage(raw: string | unknown): string {
  const msg = typeof raw === "string" ? raw : raw instanceof Error ? raw.message : "Something went wrong.";

  // Exact matches for our known backend messages
  if (msg.includes("private")) {
    return "That Letterboxd profile is private. Only public profiles work. Try 'Any Film' mode instead.";
  }
  if (msg.includes("not found") || msg.includes("404")) {
    return "Profile not found. Double-check the username spelling.";
  }
  if (msg.includes("Cannot reach Letterboxd") || msg.includes("blocking")) {
    return "Letterboxd is temporarily unreachable. Try 'Any Film' mode instead.";
  }
  if (msg.includes("couldn't read") || msg.includes("empty")) {
    return "We couldn't read any films from that profile. Try 'Any Film' mode instead.";
  }
  if (msg.includes("Invalid username")) {
    return "Invalid username. Use only letters, numbers, hyphens, and underscores.";
  }
  if (msg.includes("intersection") || msg.includes("overlap")) {
    return "Too few of your watched films are in our dataset. Try 'Any Film' mode instead.";
  }
  if (msg.includes("UNAUTHORIZED")) {
    return "Please sign in to do that.";
  }
  if (msg.includes("No films available") || msg.includes("dataset")) {
    return "The film database isn't loaded. Try again in a moment.";
  }
  if (msg.includes("database") || msg.includes("ID") || msg.includes("record")) {
    return "A server error occurred. Please try again.";
  }

  // Generic fallback — strip any internal-looking codes
  const cleaned = msg
    .replace(/\b[A-Z_]{6,}\b/g, "") // remove SCREAMING_SNAKE_CASE codes
    .replace(/\s+/g, " ")
    .trim();

  if (cleaned.length > 10 && cleaned.length < 200) {
    return cleaned;
  }

  return "Something went wrong. Please try again.";
}
