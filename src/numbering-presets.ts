import { HeadingToolsSettings } from "./heading-utils";
import {
  HeadingNumberingConfig,
  HeadingNumberingConfigs,
  createDefaultNumberingConfigs,
  createNumberingConfigs,
} from "./numbering-model";

export const CUSTOM_NUMBERING_PRESET_ID = "custom";
export const CUSTOM_NUMBERING_PRESET_LABEL = "Custom (Edit H1-H6 manually)";

export interface HeadingNumberingPreset {
  configs: HeadingNumberingConfigs;
  description: string;
  id: string;
  label: string;
}

const DECIMAL_PATH: HeadingNumberingConfig = {
  format: "decimal",
  pattern: "{{number}} ",
  source: "path",
};

export const NUMBERING_PRESETS: HeadingNumberingPreset[] = [
  {
    id: "arabic-simple",
    label: "Technical Outline (1 / 1.1 / 1.1.1)",
    description: "Plain multi-level numbering like 1 / 1.1 / 1.1.1.",
    configs: createDefaultNumberingConfigs(),
  },
  {
    id: "arabic-h1-dot",
    label: "H1 Dot Outline (1. / 1.1 / 1.1.1)",
    description: "H1 uses 1. while deeper levels stay 1.1 / 1.1.1.",
    configs: createNumberingConfigs((level) =>
      level === 1
        ? {
            format: "decimal",
            pattern: "{{number}}. ",
            source: "current",
          }
        : DECIMAL_PATH,
    ),
  },
  {
    id: "chinese-formal",
    label: "Chinese Formal (一、/ （一）/ 1. / （1）)",
    description:
      "Common Chinese outline numbering where each level uses its own number.",
    configs: {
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
      5: {
        format: "decimal",
        pattern: "{{number}}）",
        source: "current",
      },
      6: {
        format: "lower-alpha",
        pattern: "{{number}}）",
        source: "current",
      },
    },
  },
  {
    id: "book-chapter",
    label: "Book Chapter (第1章 / 1.1 / 1.1.1)",
    description: "H1 is rendered as a chapter label; deeper levels use paths.",
    configs: createNumberingConfigs((level) =>
      level === 1
        ? {
            format: "decimal",
            pattern: "第{{number}}章 ",
            source: "current",
          }
        : DECIMAL_PATH,
    ),
  },
];

export function applyNumberingPreset(
  settings: HeadingToolsSettings,
  presetId: string,
): HeadingToolsSettings {
  const preset = getNumberingPreset(presetId);
  if (!preset) {
    return settings;
  }

  return {
    ...settings,
    numberingPresetId: preset.id,
    numberingConfigs: preset.configs,
  };
}

export function findMatchingNumberingPresetId(
  configs: HeadingNumberingConfigs,
): string {
  const match = NUMBERING_PRESETS.find((preset) =>
    areConfigsEqual(preset.configs, configs),
  );

  return match?.id ?? CUSTOM_NUMBERING_PRESET_ID;
}

export function getNumberingPreset(
  presetId?: string,
): HeadingNumberingPreset | undefined {
  return NUMBERING_PRESETS.find((preset) => preset.id === presetId);
}

export function getPresetBackedConfigs(
  presetId?: string,
): HeadingNumberingConfigs {
  return getNumberingPreset(presetId)?.configs ?? createDefaultNumberingConfigs();
}

function areConfigsEqual(
  left: HeadingNumberingConfigs,
  right: HeadingNumberingConfigs,
): boolean {
  return (
    isConfigEqual(left[1], right[1]) &&
    isConfigEqual(left[2], right[2]) &&
    isConfigEqual(left[3], right[3]) &&
    isConfigEqual(left[4], right[4]) &&
    isConfigEqual(left[5], right[5]) &&
    isConfigEqual(left[6], right[6])
  );
}

function isConfigEqual(
  left: HeadingNumberingConfig,
  right: HeadingNumberingConfig,
): boolean {
  return (
    left.format === right.format &&
    left.pattern === right.pattern &&
    left.source === right.source
  );
}
