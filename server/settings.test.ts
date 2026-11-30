import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { defaultSettings, isAgentModel, modelSchema, SettingsStore } from "./settings.js";
import { modelLabel } from "../src/models.js";

describe("model settings compatibility", () => {
  it.each([
    ["gpt-5.6-terra", "gpt-6.1-terra"],
    ["gpt-6-sol", "gpt-6.2-sol"],
    ["gpt-6.1-sol", "gpt-6.2-sol"],
    ["gpt-5.6-sol", "gpt-6.2-sol"],
  ])("migrates retired saved %s preferences without losing custom settings", async (defaultModel, migratedModel) => {
    const root = await mkdtemp(join(tmpdir(), "school-settings-"));
    const path = join(root, "settings.json");
    try {
      const legacy = {
        ...structuredClone(defaultSettings),
        defaultModel,
        featureModels: {
          problemExtraction: "gpt-5.6-luna", answerKey: "gpt-5.6-sol",
          studyGuide: "gpt-5.6-terra", assignmentNavigation: "gpt-6-sol",
        },
        prompts: { ...defaultSettings.prompts, studyGuide: "Preserve this customized study guide prompt." },
        cache: { ...defaultSettings.cache, ttlMinutes: 77 },
      };
      await writeFile(path, JSON.stringify(legacy));
      const store = new SettingsStore(path);
      const settings = await store.get();
      expect(settings.defaultModel).toBe(migratedModel);
      expect(settings.featureModels).toEqual({
        problemExtraction: "gpt-6-luna", answerKey: "gpt-6.2-sol",
        studyGuide: "gpt-6.1-terra", assignmentNavigation: "gpt-6.2-sol",
      });
      expect(settings.prompts).toEqual(legacy.prompts);
      expect(settings.cache.ttlMinutes).toBe(77);
      expect(settings.connections).toEqual(legacy.connections);
      await store.save(settings);
      expect(JSON.parse(await readFile(path, "utf8"))).toEqual(settings);
      await expect(store.get()).resolves.toEqual(settings);
      await expect(store.save(legacy)).rejects.toThrow();
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });

  it("falls back per field from a saved Luna Reserve choice and rejects it for new saves", async () => {
    const root = await mkdtemp(join(tmpdir(), "school-settings-"));
    const path = join(root, "settings.json");
    const store = new SettingsStore(path);
    try {
      const saved = {
        ...structuredClone(defaultSettings),
        featureModels: { ...defaultSettings.featureModels, studyGuide: "gpt-6-luna-reserve", answerKey: "gpt-6.2-sol" },
        prompts: { ...defaultSettings.prompts, answerKey: "Keep this customized answer-key prompt." },
      };
      await writeFile(path, JSON.stringify(saved), "utf8");
      await expect(store.save(saved)).rejects.toThrow(/gpt-6-luna-reserve is not a model Codex currently supports/u);

      const settings = await store.get();
      expect(settings.featureModels).toEqual({ ...defaultSettings.featureModels, answerKey: "gpt-6.2-sol" });
      expect(settings.prompts.answerKey).toBe("Keep this customized answer-key prompt.");
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });

  it("accepts verified current IDs and rejects retired models for new runs", () => {
    for (const model of ["gpt-6.2-sol", "gpt-6.1-terra", "gpt-6-luna"]) {
      expect(modelSchema.parse(model)).toBe(model);
      expect(isAgentModel(model, "claude")).toBe(false);
    }
    for (const model of ["gpt-6.1-sol", "gpt-6-sol", "gpt-5.6-sol", "gpt-5.6-luna", "gpt-5.6-terra", "GPT-6 Luna"]) {
      expect(modelSchema.safeParse(model).success).toBe(false);
    }
    expect(modelLabel("gpt-6-luna")).toBe("GPT-6 Luna");
    expect(modelLabel("gpt-6-sol")).toBe("GPT-6 Sol");
    expect(modelLabel("gpt-6.1-sol")).toBe("GPT-6.1 Sol");
    expect(modelLabel("gpt-5.6-terra")).toBe("GPT-5.6 Terra");
    expect(modelLabel("unknown-historical-model")).toBe("unknown-historical-model");
  });

  it("labels Claude model IDs, including dated ones", () => {
    expect(modelLabel("claude-opus-5")).toBe("Claude Opus 5");
    expect(modelLabel("claude-opus-5-5")).toBe("Claude Opus 5.5");
    expect(modelLabel("claude-fable-5-1")).toBe("Claude Fable 5.1");
    expect(modelLabel("claude-sonnet-4-6")).toBe("Claude Sonnet 4.6");
    expect(modelLabel("claude-haiku-4-5-20251001")).toBe("Claude Haiku 4.5");
  });
});

describe("Claude settings", () => {
  it("adds Claude defaults to settings saved before Claude support", async () => {
    const root = await mkdtemp(join(tmpdir(), "school-settings-"));
    const path = join(root, "settings.json");
    try {
      const { claude, ...legacy } = structuredClone(defaultSettings);
      void claude;
      await writeFile(path, JSON.stringify({ ...legacy, reasoningEffort: "medium" }));
      const settings = await new SettingsStore(path).get();
      expect(settings.claude).toEqual({ model: "claude-opus-5-5", reasoningEffort: "high" });
      expect(settings.reasoningEffort).toBe("medium");
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });

  it.each([
    ["claude-opus-5", "claude-opus-5-5"],
    ["claude-sonnet-5", "claude-sonnet-5-5"],
    ["claude-haiku-4-5-20251001", "claude-haiku-5-5"],
    ["claude-fable-5-1", "claude-opus-5-5"],
  ])("loads an updated Claude model for a saved %s selection", async (model, migratedModel) => {
    const root = await mkdtemp(join(tmpdir(), "school-settings-"));
    const path = join(root, "settings.json");
    const store = new SettingsStore(path);
    try {
      const legacy = { ...structuredClone(defaultSettings), claude: { model, reasoningEffort: "max" } };
      await writeFile(path, JSON.stringify(legacy));
      const settings = await store.get();
      expect(settings.claude).toEqual({ model: migratedModel, reasoningEffort: "max" });
      await expect(store.save(settings)).resolves.toEqual(settings);
      await expect(store.save(legacy)).rejects.toThrow(/not a model the dashboard currently supports for Claude/u);
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });
});

describe("Task Sync link setting", () => {
  it("defaults to automatic for settings saved before it existed and accepts only web addresses", async () => {
    const root = await mkdtemp(join(tmpdir(), "school-settings-"));
    const path = join(root, "settings.json");
    try {
      const legacy = structuredClone(defaultSettings) as { connections: Record<string, string> };
      delete legacy.connections.taskSyncDashboardUrl;
      await writeFile(path, JSON.stringify(legacy));
      const store = new SettingsStore(path);
      const settings = await store.get();
      expect(settings.connections.taskSyncDashboardUrl).toBe("");

      const saved = await store.save({ ...settings, connections: { ...settings.connections, taskSyncDashboardUrl: "http://latitude7370:8890" } });
      expect(saved.connections.taskSyncDashboardUrl).toBe("http://latitude7370:8890");
      await expect(store.save({ ...settings, connections: { ...settings.connections, taskSyncDashboardUrl: "javascript:alert(1)" } }))
        .rejects.toThrow();
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });
});
