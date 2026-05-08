import { describe, expect, it } from "vitest";

import { DEFAULT_SETTINGS } from "../src/heading-utils";
import { normalizeSettings } from "../src/settings-data";

describe("normalizeSettings", () => {
  it("falls back to safe defaults for invalid numbering configs and level range", () => {
    expect(
      normalizeSettings({
        currentHeadingStyleConfigs: {
          1: {
            format: "decimal",
            pattern: "Chapter {{number}}",
            source: "current",
          },
          2: {
            format: "unknown" as never,
            pattern: "Section",
            source: "other" as never,
          },
        },
        numberingConfigs: {
          1: {
            format: "decimal",
            pattern: "{{number}}.",
            source: "current",
          },
          2: {
            format: "decimal",
            pattern: "Section",
            source: "path",
          },
        },
        statsStartLevel: 5,
        statsEndLevel: 2,
        visibleLevels: {
          1: false,
          2: true,
          3: false,
          4: true,
          5: false,
          6: true,
        },
      }),
    ).toEqual({
      currentHeadingStylePresetId: "custom",
      currentHeadingStyleConfigs: {
        ...DEFAULT_SETTINGS.currentHeadingStyleConfigs,
        1: {
          format: "decimal",
          pattern: "Chapter {{number}}",
          source: "current",
        },
      },
      customCleanupRules: [],
      fileExplorerStatsDisplay: "below",
      numberingPresetId: "custom",
      numberingConfigs: {
        ...DEFAULT_SETTINGS.numberingConfigs,
        1: {
          format: "decimal",
          pattern: "{{number}}.",
          source: "current",
        },
      },
      statsStartLevel: 1,
      statsEndLevel: 6,
      visibleLevels: {
        1: false,
        2: true,
        3: false,
        4: true,
        5: false,
        6: true,
      },
      removeExistingNumberingBeforeRenumber: true,
    });
  });

  it("recognizes matching preset configs after normalization", () => {
    expect(
      normalizeSettings({
        currentHeadingStylePresetId: "chinese-formal",
        numberingPresetId: "arabic-h1-dot",
      }),
    ).toMatchObject({
      currentHeadingStylePresetId: "chinese-formal",
      currentHeadingStyleConfigs: {
        1: {
          format: "chinese",
          pattern: "{{number}}、",
          source: "current",
        },
        2: {
          format: "chinese",
          pattern: "（{{number}}）",
          source: "current",
        },
      },
      numberingPresetId: "arabic-h1-dot",
      numberingConfigs: {
        1: {
          format: "decimal",
          pattern: "{{number}}. ",
          source: "current",
        },
        2: {
          format: "decimal",
          pattern: "{{number}} ",
          source: "path",
        },
      },
    });
  });

  it("keeps valid custom cleanup rules while normalizing them", () => {
    expect(
      normalizeSettings({
        customCleanupRules: [
          {
            enabled: true,
            name: "",
            pattern: "^Section\\s+\\d+(?:\\.\\d+)*\\s*",
          },
          {
            enabled: true,
            name: "Empty Pattern",
            pattern: "   ",
          },
        ],
      }).customCleanupRules,
    ).toEqual([
      {
        enabled: true,
        id: "custom-1",
        level: "all",
        name: "Custom Rule 1",
        pattern: "^Section\\s+\\d+(?:\\.\\d+)*\\s*",
      },
    ]);
  });

  it("keeps the renumber pre-cleanup toggle when explicitly disabled", () => {
    expect(
      normalizeSettings({
        removeExistingNumberingBeforeRenumber: false,
      }).removeExistingNumberingBeforeRenumber,
    ).toBe(false);
  });

  it("normalizes the file explorer heading stats display mode", () => {
    expect(normalizeSettings().fileExplorerStatsDisplay).toBe("below");
    expect(
      normalizeSettings({
        fileExplorerStatsDisplay: "right",
      }).fileExplorerStatsDisplay,
    ).toBe("right");
    expect(
      normalizeSettings({
        fileExplorerStatsDisplay: "unknown" as never,
      }).fileExplorerStatsDisplay,
    ).toBe("below");
  });
});
