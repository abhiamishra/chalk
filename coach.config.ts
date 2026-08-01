import * as strength from "./lib/domain/strength";

// The single active domain for this deploy. Swapping domains later means
// pointing this at a different /lib/domain/<name>/index.ts — no registry.
export const activeDomain = strength;

export const defaults = {
  units: "lb" as const,
  timezone: "UTC",
  agentModel: "claude-sonnet-5",
};
