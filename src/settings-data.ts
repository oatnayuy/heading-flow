import {
  CustomHeadingCleanupRule,
  DEFAULT_SETTINGS,
  FileExplorerStatsDisplay,
  HeadingLevel,
  HeadingToolsSettings,
  sanitizeLevelRange,
} from "./heading-utils";
import { sanitizeCustomCleanupRules } from "./cleanup-rules";
import {
  findMatchingNumberingPresetId,
  getPresetBackedConfigs,
} from "./numbering-presets";
import {
  HeadingNumberingConfig,
  sanitizeNumberingConfigs,
} from "./numbering-model";

type HeadingToolsSettingsInput = Omit<
  Partial<HeadingToolsSettings>,
  "customCleanupRules" | "currentHeadingStyleConfigs" | "numberingConfigs"
> & {
  currentHeadingStyleConfigs?: Partial<
    Record<HeadingLevel, Partial<HeadingNumberingConfig>>
  >;
  customCleanupRules?: Partial<CustomHeadingCleanupRule>[];
  numberingConfigs?: Partial<Record<HeadingLevel, Partial<HeadingNumberingConfig>>>;
};

export function normalizeSettings(
  data?: HeadingToolsSettingsInput,
): HeadingToolsSettings {
  const presetBackedConfigs = getPresetBackedConfigs(data?.numberingPresetId);
  const mergedVisibleLevels = {
    ...DEFAULT_SETTINGS.visibleLevels,
    ...(data?.visibleLevels ?? {}),
  };
  const numberingConfigs = sanitizeNumberingConfigs(
    {
      ...presetBackedConfigs,
      ...(data?.numberingConfigs ?? {}),
    },
    presetBackedConfigs,
  );
  const detectedPresetId = findMatchingNumberingPresetId(numberingConfigs);
  const hasExplicitCurrentHeadingStyle =
    data?.currentHeadingStylePresetId !== undefined ||
    data?.currentHeadingStyleConfigs !== undefined;
  const currentPresetBackedConfigs = getPresetBackedConfigs(
    data?.currentHeadingStylePresetId,
  );
  const currentHeadingStyleConfigs = hasExplicitCurrentHeadingStyle
    ? sanitizeNumberingConfigs(
        {
          ...currentPresetBackedConfigs,
          ...(data?.currentHeadingStyleConfigs ?? {}),
        },
        currentPresetBackedConfigs,
      )
    : numberingConfigs;
  const customCleanupRules = sanitizeCustomCleanupRules(data?.customCleanupRules);
  const { statsEndLevel, statsStartLevel } = sanitizeLevelRange(
    data?.statsStartLevel ?? DEFAULT_SETTINGS.statsStartLevel,
    data?.statsEndLevel ?? DEFAULT_SETTINGS.statsEndLevel,
  );
  const detectedCurrentPresetId = hasExplicitCurrentHeadingStyle
    ? findMatchingNumberingPresetId(currentHeadingStyleConfigs)
    : detectedPresetId;
  const fileExplorerStatsDisplay = sanitizeFileExplorerStatsDisplay(
    data?.fileExplorerStatsDisplay,
  );

  return {
    ...DEFAULT_SETTINGS,
    ...data,
    currentHeadingStylePresetId: detectedCurrentPresetId,
    currentHeadingStyleConfigs,
    customCleanupRules,
    fileExplorerStatsDisplay,
    numberingPresetId: detectedPresetId,
    numberingConfigs,
    removeExistingNumberingBeforeRenumber:
      data?.removeExistingNumberingBeforeRenumber ??
      DEFAULT_SETTINGS.removeExistingNumberingBeforeRenumber,
    statsStartLevel,
    statsEndLevel,
    visibleLevels: {
      1: Boolean(mergedVisibleLevels[1]),
      2: Boolean(mergedVisibleLevels[2]),
      3: Boolean(mergedVisibleLevels[3]),
      4: Boolean(mergedVisibleLevels[4]),
      5: Boolean(mergedVisibleLevels[5]),
      6: Boolean(mergedVisibleLevels[6]),
    },
  };
}

function sanitizeFileExplorerStatsDisplay(
  value: unknown,
): FileExplorerStatsDisplay {
  return value === "off" || value === "below" || value === "right"
    ? value
    : DEFAULT_SETTINGS.fileExplorerStatsDisplay;
}
