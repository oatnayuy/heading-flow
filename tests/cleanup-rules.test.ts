import { describe, expect, it } from "vitest";

import { DEFAULT_SETTINGS } from "../src/heading-utils";
import {
  buildCustomCleanupRules,
  buildTemplateCleanupRules,
  matchHeadingCleanup,
  sanitizeCustomCleanupRules,
} from "../src/cleanup-rules";

describe("sanitizeCustomCleanupRules", () => {
  it("normalizes names, ids, levels, and enabled flags", () => {
    expect(
      sanitizeCustomCleanupRules([
        {
          pattern: "^Section\\s+\\d+(?:\\.\\d+)*\\s*",
        },
        {
          id: "custom-keep",
          name: "  Chapter Prefix  ",
          pattern: "Chapter\\s+\\d+\\s*",
          level: 9 as never,
          enabled: false,
        },
      ]),
    ).toEqual([
      {
        enabled: true,
        id: "custom-1",
        level: "all",
        name: "Custom Rule 1",
        pattern: "^Section\\s+\\d+(?:\\.\\d+)*\\s*",
      },
      {
        enabled: false,
        id: "custom-keep",
        level: "all",
        name: "Chapter Prefix",
        pattern: "Chapter\\s+\\d+\\s*",
      },
    ]);
  });
});

describe("matchHeadingCleanup", () => {
  it("matches numbering style rules generated from the current template", () => {
    const rules = buildTemplateCleanupRules(DEFAULT_SETTINGS.numberingConfigs);

    const match = matchHeadingCleanup("1 Introduction", 1, rules);

    expect(match.rule?.source).toBe("template");
    expect(match.rule?.name).toBe("H1 pattern");
    expect(match.removedPrefix).toBe("1 ");
    expect(match.cleanedTitle).toBe("Introduction");
  });

  it("applies a custom regex only to the configured level", () => {
    const rules = buildCustomCleanupRules([
      {
        enabled: true,
        id: "custom-english",
        level: 2,
        name: "English Section",
        pattern: "^Section\\s+\\d+(?:\\.\\d+)*\\s*",
      },
    ]);

    expect(matchHeadingCleanup("Section 1.1 Scope", 1, rules).rule).toBeNull();
    expect(matchHeadingCleanup("Section 1.1 Scope", 2, rules).rule?.source).toBe(
      "custom",
    );
  });

  it("ignores invalid custom regex rules without guessing another style", () => {
    const rules = buildCustomCleanupRules([
      {
        enabled: true,
        id: "custom-invalid",
        level: "all",
        name: "Broken Rule",
        pattern: "(",
      },
    ]);

    const match = matchHeadingCleanup("（一）范围", 2, rules);

    expect(match.rule).toBeNull();
    expect(match.cleanedTitle).toBe("（一）范围");
  });
});
