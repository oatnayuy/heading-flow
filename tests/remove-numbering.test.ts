import { describe, expect, it } from "vitest";

import {
  buildHeadingNumberRemovalPreview,
  removeHeadingNumbering,
} from "../src/remove-numbering";
import { normalizeSettings } from "../src/settings-data";

describe("buildHeadingNumberRemovalPreview", () => {
  it("tolerates optional whitespace after an explicit numbering separator", () => {
    const compactSettings = normalizeSettings({
      currentHeadingStyleConfigs: {
        1: {
          format: "decimal",
          pattern: "{{number}}.",
          source: "current",
        },
      },
    });
    const spacedSettings = normalizeSettings({
      currentHeadingStyleConfigs: {
        ...compactSettings.currentHeadingStyleConfigs,
        1: {
          format: "decimal",
          pattern: "{{number}}. ",
          source: "current",
        },
      },
    });

    expect(buildHeadingNumberRemovalPreview("# 1.Intro", compactSettings).content)
      .toBe("# Intro");
    expect(buildHeadingNumberRemovalPreview("# 1. Intro", compactSettings).content)
      .toBe("# Intro");
    expect(buildHeadingNumberRemovalPreview("# 1.Intro", spacedSettings).content)
      .toBe("# Intro");
    expect(buildHeadingNumberRemovalPreview("# 1. Intro", spacedSettings).content)
      .toBe("# Intro");
  });

  it("matches compact and spaced H1 dot headings from the Arabic H1 Dot preset", () => {
    const settings = normalizeSettings({
      currentHeadingStylePresetId: "arabic-h1-dot",
    });

    const preview = buildHeadingNumberRemovalPreview(
      "# 1.Intro\n# 2. Intro",
      settings,
    );

    expect(preview.changedHeadingCount).toBe(2);
    expect(preview.content).toBe("# Intro\n# Intro");
  });

  it("does not remove Arabic numbering from H2 when Chinese Formal expects Chinese brackets", () => {
    const settings = normalizeSettings({
      currentHeadingStylePresetId: "chinese-formal",
    });

    const preview = buildHeadingNumberRemovalPreview(
      "## 1. 内存分配模型\n## （一）并发模型基础",
      settings,
    );

    expect(preview.changedHeadingCount).toBe(1);
    expect(preview.content).toBe("## 1. 内存分配模型\n## 并发模型基础");
    expect(preview.rows[0].matchedRuleName).toBeNull();
    expect(preview.rows[1].matchedRuleName).toBe("H2 pattern");
  });

  it("uses numbering style rules by default and ignores advanced regex rules", () => {
    const settings = normalizeSettings({
      currentHeadingStylePresetId: "arabic-simple",
      customCleanupRules: [
        {
          enabled: true,
          id: "custom-section",
          level: 2,
          name: "Section Prefix",
          pattern: "^Section\\s+\\d+(?:\\.\\d+)*\\s*",
        },
      ],
    });

    const preview = buildHeadingNumberRemovalPreview(
      "## Section 1.1 Scope\n## 1.1 Timeline",
      settings,
    );

    expect(preview.changedHeadingCount).toBe(1);
    expect(preview.content).toBe("## Section 1.1 Scope\n## Timeline");
    expect(preview.rows[0].matchedRuleName).toBeNull();
    expect(preview.rows[1].matchedRuleName).toBe("H2 pattern");
  });

  it("uses only advanced regex rules when remove mode is regex-rules", () => {
    const settings = normalizeSettings({
      currentHeadingStylePresetId: "arabic-simple",
      customCleanupRules: [
        {
          enabled: true,
          id: "custom-section",
          level: 2,
          name: "Section Prefix",
          pattern: "^Section\\s+\\d+(?:\\.\\d+)*\\s*",
        },
      ],
    });

    const preview = buildHeadingNumberRemovalPreview(
      "## Section 1.1 Scope\n## 1.1 Timeline",
      settings,
      { mode: "regex-rules" },
    );

    expect(preview.changedHeadingCount).toBe(1);
    expect(preview.content).toBe("## Scope\n## 1.1 Timeline");
    expect(preview.rows[0].matchedRuleName).toBe("Section Prefix");
    expect(preview.rows[1].matchedRuleName).toBeNull();
  });

  it("removes numbering by using the configured current heading style templates", () => {
    const settings = normalizeSettings({
      currentHeadingStyleConfigs: {
        1: {
          format: "decimal",
          pattern: "Chapter {{number}} ",
          source: "current",
        },
        2: {
          format: "decimal",
          pattern: "Section {{number}} ",
          source: "path",
        },
      },
    });
    const content = [
      "# Chapter 9 Intro",
      "## Section 9.3 Scope",
      "### 9.3.1 Details",
    ].join("\n");

    const preview = buildHeadingNumberRemovalPreview(content, settings);

    expect(preview.changedHeadingCount).toBe(3);
    expect(preview.content).toBe("# Intro\n## Scope\n### Details");
    expect(
      preview.rows.filter((row) => row.willChange).map((row) => row.finalTitle),
    ).toEqual(["Intro", "Scope", "Details"]);
  });

  it("matches direct removal output", () => {
    const settings = normalizeSettings({
      currentHeadingStylePresetId: "arabic-simple",
    });
    const content = "# 1 Intro\n## 1.1 Scope";

    const preview = buildHeadingNumberRemovalPreview(content, settings);
    const result = removeHeadingNumbering(content, settings);

    expect(result.content).toBe(preview.content);
    expect(result.changedHeadingCount).toBe(preview.changedHeadingCount);
  });
});
