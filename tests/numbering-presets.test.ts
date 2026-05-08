import { describe, expect, it } from "vitest";

import { DEFAULT_SETTINGS } from "../src/heading-utils";
import {
  CUSTOM_NUMBERING_PRESET_ID,
  CUSTOM_NUMBERING_PRESET_LABEL,
  NUMBERING_PRESETS,
  applyNumberingPreset,
  findMatchingNumberingPresetId,
} from "../src/numbering-presets";

describe("findMatchingNumberingPresetId", () => {
  it("detects the built-in preset when configs match exactly", () => {
    const preset = NUMBERING_PRESETS.find((item) => item.id === "arabic-h1-dot");
    expect(preset).toBeDefined();

    expect(findMatchingNumberingPresetId(preset!.configs)).toBe("arabic-h1-dot");
  });

  it("falls back to custom when configs no longer match a preset", () => {
    expect(
      findMatchingNumberingPresetId({
        ...DEFAULT_SETTINGS.numberingConfigs,
        4: {
          format: "decimal",
          pattern: "Appendix {{number}}",
          source: "current",
        },
      }),
    ).toBe(CUSTOM_NUMBERING_PRESET_ID);
  });
});

describe("applyNumberingPreset", () => {
  it("fills all heading configs from the selected preset", () => {
    const result = applyNumberingPreset(DEFAULT_SETTINGS, "chinese-formal");

    expect(result.numberingPresetId).toBe("chinese-formal");
    expect(result.numberingConfigs).toMatchObject({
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
      3: {
        format: "decimal",
        pattern: "{{number}}. ",
        source: "current",
      },
      4: {
        format: "decimal",
        pattern: "（{{number}}）",
        source: "current",
      },
    });
  });
});

describe("custom preset label", () => {
  it("uses a clearer label for manual editing", () => {
    expect(CUSTOM_NUMBERING_PRESET_LABEL).toBe(
      "Custom (Edit H1-H6 manually)",
    );
  });
});
