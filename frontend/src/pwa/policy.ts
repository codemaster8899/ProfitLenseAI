export type CacheDecision = "skip" | "asset" | "navigate";

export function cacheDecision(pathname: string, method: string): CacheDecision {
  if (method !== "GET") return "skip";
  if (pathname.startsWith("/api")) return "skip";
  if (pathname.startsWith("/assets/")) return "asset";
  return "navigate";
}
