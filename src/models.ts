// Which agent runs a turn: Codex (@openai/codex-sdk) or Claude (@anthropic-ai/claude-agent-sdk).
export const agentProviders = ["codex", "claude"] as const;
export type AgentProvider = typeof agentProviders[number];

// Runs saved before Claude support have no provider; they ran on Codex.
export function providerLabel(provider: AgentProvider | undefined): string {
  return provider === "claude" ? "Claude" : "Codex";
}

// Effort levels both agents accept. "default" in the quick switch keeps the configured behavior
// (the Settings default, and xhigh for problem extraction).
export const effortLevels = ["low", "medium", "high", "xhigh", "max"] as const;
export type EffortLevel = typeof effortLevels[number];
export type EffortChoice = "default" | EffortLevel;

export function codexEffort(effort: EffortLevel | "none" | "minimal"): EffortLevel {
  return effort === "none" || effort === "minimal" ? "low" : effort;
}

export function effortLabel(effort: string): string {
  if (effort === "default") return "Default";
  if (effort === "xhigh") return "Extra high";
  return `${effort.charAt(0).toUpperCase()}${effort.slice(1)}`;
}

// API IDs (also passed unchanged by @openai/codex-sdk to Codex --model).
export const modelNames = ["gpt-6.2-sol", "gpt-6.1-terra", "gpt-6-luna"] as const;
export type ModelName = typeof modelNames[number];

export const claudeModelNames = ["claude-opus-5-5", "claude-sonnet-5-5", "claude-haiku-5-5"] as const;
export const DEFAULT_CLAUDE_MODEL = claudeModelNames[0];

// Keep historical IDs intact for display; they are not selectable for new runs.
export function modelLabel(model: string): string {
  const claude = model.match(/^claude-([a-z]+)-(\d+(?:-\d{1,2})*?)(?:-\d{8})?$/u);
  if (claude) return `Claude ${claude[1]!.charAt(0).toUpperCase()}${claude[1]!.slice(1)} ${claude[2]!.replaceAll("-", ".")}`;
  return model.replace(/^gpt-([\d.]+)-(.+)$/u, (_match, version: string, name: string) =>
    `GPT-${version} ${name.split("-").map((part) => `${part.charAt(0).toUpperCase()}${part.slice(1)}`).join(" ")}`);
}

export function migrateSavedModel(model: unknown): unknown {
  if (model === "gpt-6.1-sol" || model === "gpt-6-sol" || model === "gpt-5.6-sol") return "gpt-6.2-sol";
  if (model === "gpt-5.6-terra") return "gpt-6.1-terra";
  if (model === "gpt-5.6-luna") return "gpt-6-luna";
  return model;
}

export function migrateSavedClaudeModel(model: string): string {
  const family = /^claude-[a-z]+(?=-\d)/u.exec(model)?.[0];
  return family ? claudeModelNames.find((id) => id.startsWith(`${family}-`)) ?? model : model;
}
