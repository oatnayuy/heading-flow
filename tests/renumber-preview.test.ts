import { describe, expect, it } from "vitest";

import { buildHeadingRenumberPreview, renumberHeadings } from "../src/renumber-preview";
import { normalizeSettings } from "../src/settings-data";

describe("buildHeadingRenumberPreview", () => {
  it("uses template whitespace exactly when rendering new numbering", () => {
    const compactSettings = normalizeSettings({
      numberingConfigs: {
        1: {
          format: "decimal",
          pattern: "{{number}}.",
          source: "current",
        },
      },
      removeExistingNumberingBeforeRenumber: false,
    });
    const spacedSettings = normalizeSettings({
      numberingConfigs: {
        ...compactSettings.numberingConfigs,
        1: {
          format: "decimal",
          pattern: "{{number}}. ",
          source: "current",
        },
      },
      removeExistingNumberingBeforeRenumber: false,
    });

    expect(buildHeadingRenumberPreview("# Intro", compactSettings).content).toBe(
      "# 1.Intro",
    );
    expect(buildHeadingRenumberPreview("# Intro", spacedSettings).content).toBe(
      "# 1. Intro",
    );
  });

  it("keeps existing numbering when pre-cleanup is disabled", () => {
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
      numberingPresetId: "arabic-simple",
      removeExistingNumberingBeforeRenumber: false,
    });
    const content = "# Chapter 9 Intro\n## Section 9.3 Scope";

    const preview = buildHeadingRenumberPreview(content, settings);

    expect(preview.content).toBe("# 1 Chapter 9 Intro\n## 1.1 Section 9.3 Scope");
  });

  it("uses the configured cleanup numbering style before applying a different target style", () => {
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
      numberingPresetId: "arabic-simple",
      numberingConfigs: {
        1: {
          format: "decimal",
          pattern: "{{number}}、",
          source: "current",
        },
        2: {
          format: "decimal",
          pattern: "（{{number}}）",
          source: "current",
        },
      },
      removeExistingNumberingBeforeRenumber: true,
    });
    const content = "# Chapter 9 Intro\n## Section 9.3 Scope";

    const preview = buildHeadingRenumberPreview(content, settings);

    expect(preview.content).toBe("# 1、Intro\n## （1）Scope");
    expect(preview.replacedHeadingCount).toBe(2);
  });

  it("ignores advanced regex cleanup rules during renumber pre-cleanup", () => {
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
      numberingPresetId: "arabic-simple",
      removeExistingNumberingBeforeRenumber: true,
    });

    const preview = buildHeadingRenumberPreview(
      "## Section 1.1 Scope\n## 1.1 Timeline",
      settings,
    );

    expect(preview.replacedHeadingCount).toBe(1);
    expect(preview.content).toBe("## 1 Section 1.1 Scope\n## 2 Timeline");
    expect(preview.rows[0].matchedRuleName).toBeNull();
    expect(preview.rows[1].matchedRuleName).toBe("H2 pattern");
  });

  it("shows all headings in document order and reports matched style rules", () => {
    const settings = normalizeSettings();
    const content = [
      "# 1 Introduction",
      "## 1.1 Scope",
      "### 1.1.1 Details",
      "## 1.2 Timeline",
    ].join("\n");

    const preview = buildHeadingRenumberPreview(content, settings);

    expect(preview.headingCount).toBe(4);
    expect(preview.replacedHeadingCount).toBe(4);
    expect(
      preview.rows.map((row) => ({
        finalTitle: row.finalTitle,
        level: row.level,
        matchedRuleName: row.matchedRuleName,
        originalTitle: row.originalTitle,
      })),
    ).toEqual([
      {
        finalTitle: "1 Introduction",
        level: 1,
        matchedRuleName: "H1 pattern",
        originalTitle: "1 Introduction",
      },
      {
        finalTitle: "1.1 Scope",
        level: 2,
        matchedRuleName: "H2 pattern",
        originalTitle: "1.1 Scope",
      },
      {
        finalTitle: "1.1.1 Details",
        level: 3,
        matchedRuleName: "H3 pattern",
        originalTitle: "1.1.1 Details",
      },
      {
        finalTitle: "1.2 Timeline",
        level: 2,
        matchedRuleName: "H2 pattern",
        originalTitle: "1.2 Timeline",
      },
    ]);
  });

  it("uses the same final content for preview and direct renumbering", () => {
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
      numberingConfigs: {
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
      removeExistingNumberingBeforeRenumber: true,
    });
    const content = "# Chapter 9 Intro\n## Section 9.3 Scope";

    const preview = buildHeadingRenumberPreview(content, settings);
    const result = renumberHeadings(content, settings);

    expect(result.content).toBe(preview.content);
    expect(result.replacedHeadingCount).toBe(preview.replacedHeadingCount);
    expect(preview.content).toBe("# Chapter 1 Intro\n## Section 1.1 Scope");
  });
});
