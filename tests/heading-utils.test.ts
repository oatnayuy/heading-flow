import { describe, expect, it } from "vitest";
import {
  DEFAULT_SETTINGS,
  countHeadingsInContent,
  formatHeadingCounts,
} from "../src/heading-utils";
import { HeadingNumberingConfigs } from "../src/numbering-model";
import { normalizeSettings } from "../src/settings-data";
import { renumberHeadings } from "../src/renumber-preview";

function createConfigs(
  overrides: Partial<HeadingNumberingConfigs> = {},
): HeadingNumberingConfigs {
  return {
    ...DEFAULT_SETTINGS.numberingConfigs,
    ...overrides,
  };
}

function createSettings(
  overrides: Partial<ReturnType<typeof normalizeSettings>> = {},
) {
  return normalizeSettings({
    numberingConfigs: createConfigs(
      overrides.numberingConfigs ?? {},
    ),
    ...overrides,
  });
}

describe("countHeadingsInContent", () => {
  it("counts ATX and Setext headings while ignoring fenced code blocks", () => {
    const content = [
      "# Intro",
      "## Scope",
      "Paragraph",
      "Release notes",
      "-----",
      "```md",
      "### Ignored",
      "```",
      "Heading",
      "=====",
    ].join("\n");

    expect(countHeadingsInContent(content)).toEqual({
      1: 2,
      2: 2,
      3: 0,
      4: 0,
      5: 0,
      6: 0,
    });
  });

  it("ignores YAML frontmatter when counting headings", () => {
    const content = [
      "---",
      "type: project",
      "status: active",
      "due: 2026-05-18",
      "Priority:",
      "---",
      "## Outcome",
    ].join("\n");

    expect(countHeadingsInContent(content)).toEqual({
      1: 0,
      2: 1,
      3: 0,
      4: 0,
      5: 0,
      6: 0,
    });
  });
});

describe("formatHeadingCounts", () => {
  it("shows only visible levels and ignores legacy start/end range settings", () => {
    const text = formatHeadingCounts(
      { 1: 3, 2: 4, 3: 7, 4: 1, 5: 0, 6: 0 },
      {
        ...DEFAULT_SETTINGS,
        visibleLevels: {
          1: false,
          2: true,
          3: true,
          4: false,
          5: false,
          6: true,
        },
        statsStartLevel: 2,
        statsEndLevel: 4,
      },
    );

    expect(text).toBe("H2:4 H3:7 H6:0");
  });

  it("returns an empty string when every heading level is hidden", () => {
    const text = formatHeadingCounts(
      { 1: 3, 2: 4, 3: 7, 4: 1, 5: 0, 6: 0 },
      {
        ...DEFAULT_SETTINGS,
        visibleLevels: {
          1: false,
          2: false,
          3: false,
          4: false,
          5: false,
          6: false,
        },
      },
    );

    expect(text).toBe("");
  });
});

describe("renumberHeadings", () => {
  it("numbers headings hierarchically and replaces old numbering", () => {
    const content = [
      "# 9 Old intro",
      "## 9.3 Old scope",
      "### Details",
      "Overview",
      "-----",
    ].join("\n");

    const result = renumberHeadings(
      content,
      createSettings(),
    );

    expect(result.changed).toBe(true);
    expect(result.headingCount).toBe(4);
    expect(result.replacedHeadingCount).toBe(2);
    expect(result.content).toBe(
      [
        "# 1 Old intro",
        "## 1.1 Old scope",
        "### 1.1.1 Details",
        "1.2 Overview",
        "-----",
      ].join("\n"),
    );
  });

  it("applies per-level templates to the generated number", () => {
    const result = renumberHeadings(
      "# Intro\n## Scope\n### Details",
      createSettings({
        numberingConfigs: {
          ...DEFAULT_SETTINGS.numberingConfigs,
          1: {
            format: "decimal",
            pattern: "{{number}}.",
            source: "current",
          },
        },
      }),
    );

    expect(result.content).toBe("# 1.Intro\n## 1.1 Scope\n### 1.1.1 Details");
  });

  it("applies a custom template around the generated number", () => {
    const result = renumberHeadings(
      "## Scope",
      createSettings({
        numberingConfigs: {
          ...DEFAULT_SETTINGS.numberingConfigs,
          2: {
            format: "decimal",
            pattern: "[{{number}}]",
            source: "path",
          },
        },
      }),
    );

    expect(result.content).toBe("## [1]Scope");
  });

  it("replaces old prefixes that were produced by another preset", () => {
    const result = renumberHeadings(
      "# Chapter 9 Intro\n## Section 9.3 Scope",
      createSettings({
        numberingConfigs: {
          ...DEFAULT_SETTINGS.numberingConfigs,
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
      }),
    );

    expect(result.content).toBe("# Chapter 1 Intro\n## Section 1.1 Scope");
    expect(result.replacedHeadingCount).toBe(2);
  });

  it("reports zero replacements when it adds numbering to previously plain headings", () => {
    const result = renumberHeadings(
      "# Intro\n## Scope",
      createSettings(),
    );

    expect(result.replacedHeadingCount).toBe(0);
  });
});
