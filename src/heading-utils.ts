import { createDefaultNumberingConfigs } from "./numbering-model";
import type { HeadingNumberingConfigs } from "./numbering-model";

export {
  CURRENT_NUMBER_TOKEN,
  NUMBER_TOKEN,
  NUMBERING_FORMAT_OPTIONS,
  NUMBERING_SOURCE_OPTIONS,
  PATH_NUMBER_TOKEN,
  type HeadingNumberingConfig,
  type HeadingNumberingConfigs,
  type NumberingFormat,
  type NumberingSource,
} from "./numbering-model";

export type HeadingLevel = 1 | 2 | 3 | 4 | 5 | 6;
export type HeadingCleanupRuleLevel = "all" | HeadingLevel;
export type FileExplorerStatsDisplay = "off" | "below" | "right";

export interface CustomHeadingCleanupRule {
  enabled: boolean;
  id: string;
  level: HeadingCleanupRuleLevel;
  name: string;
  pattern: string;
}

export interface HeadingToolsSettings {
  currentHeadingStylePresetId: string;
  currentHeadingStyleConfigs: HeadingNumberingConfigs;
  customCleanupRules: CustomHeadingCleanupRule[];
  fileExplorerStatsDisplay: FileExplorerStatsDisplay;
  numberingPresetId: string;
  numberingConfigs: HeadingNumberingConfigs;
  removeExistingNumberingBeforeRenumber: boolean;
  statsStartLevel: HeadingLevel;
  statsEndLevel: HeadingLevel;
  visibleLevels: Record<HeadingLevel, boolean>;
}

export interface HeadingCountMap extends Record<HeadingLevel, number> {}

export interface ParsedHeading {
  kind: "atx" | "setext";
  level: HeadingLevel;
  lineIndex: number;
  rawTitle: string;
}

const LEVELS: HeadingLevel[] = [1, 2, 3, 4, 5, 6];

export const DEFAULT_SETTINGS: HeadingToolsSettings = {
  currentHeadingStylePresetId: "arabic-simple",
  currentHeadingStyleConfigs: createDefaultNumberingConfigs(),
  customCleanupRules: [],
  fileExplorerStatsDisplay: "below",
  numberingPresetId: "arabic-simple",
  numberingConfigs: createDefaultNumberingConfigs(),
  removeExistingNumberingBeforeRenumber: true,
  statsStartLevel: 1,
  statsEndLevel: 6,
  visibleLevels: {
    1: true,
    2: true,
    3: true,
    4: false,
    5: false,
    6: false,
  },
};

export function countHeadingsInContent(content: string): HeadingCountMap {
  const counts = createEmptyHeadingCounts();

  for (const heading of parseHeadings(content)) {
    counts[heading.level] += 1;
  }

  return counts;
}

export function countHeadingsFromLevels(levels: number[]): HeadingCountMap {
  const counts = createEmptyHeadingCounts();

  for (const level of levels) {
    if (isHeadingLevel(level)) {
      counts[level] += 1;
    }
  }

  return counts;
}

export function formatHeadingCounts(
  counts: HeadingCountMap,
  settings: HeadingToolsSettings,
): string {
  const segments: string[] = [];

  for (let level = 1; level <= 6; level += 1) {
    const currentLevel = level as HeadingLevel;
    if (settings.visibleLevels[currentLevel]) {
      segments.push(`H${currentLevel}:${counts[currentLevel]}`);
    }
  }

  return segments.join(" ");
}

export function sanitizeLevelRange(
  startLevel: number,
  endLevel: number,
): Pick<HeadingToolsSettings, "statsStartLevel" | "statsEndLevel"> {
  const safeStart = isHeadingLevel(startLevel)
    ? startLevel
    : DEFAULT_SETTINGS.statsStartLevel;
  const safeEnd = isHeadingLevel(endLevel)
    ? endLevel
    : DEFAULT_SETTINGS.statsEndLevel;

  if (safeStart > safeEnd) {
    return {
      statsStartLevel: DEFAULT_SETTINGS.statsStartLevel,
      statsEndLevel: DEFAULT_SETTINGS.statsEndLevel,
    };
  }

  return {
    statsStartLevel: safeStart,
    statsEndLevel: safeEnd,
  };
}

export function createEmptyHeadingCounts(): HeadingCountMap {
  return {
    1: 0,
    2: 0,
    3: 0,
    4: 0,
    5: 0,
    6: 0,
  };
}

export function parseHeadings(content: string): ParsedHeading[] {
  const lines = content.split(/\r?\n/);
  const headings: ParsedHeading[] = [];
  const frontmatterEndLine = findFrontmatterEndLine(lines);
  let activeFence: { character: "`" | "~"; length: number } | null = null;

  for (let lineIndex = 0; lineIndex < lines.length; lineIndex += 1) {
    if (frontmatterEndLine >= 0 && lineIndex <= frontmatterEndLine) {
      continue;
    }

    const line = lines[lineIndex];
    const fenceState = updateFenceState(line, activeFence);
    if (fenceState.toggled) {
      activeFence = fenceState.nextFence;
      continue;
    }

    if (activeFence) {
      continue;
    }

    const atxHeading = parseAtxHeading(line, lineIndex);
    if (atxHeading) {
      headings.push(atxHeading);
      continue;
    }

    const underline = lines[lineIndex + 1];
    if (underline) {
      const setextHeading = parseSetextHeading(line, underline, lineIndex);
      if (setextHeading) {
        headings.push(setextHeading);
      }
    }
  }

  return headings;
}

function findFrontmatterEndLine(lines: string[]): number {
  const firstLine = lines[0]?.replace(/^\uFEFF/, "").trim();
  if (firstLine !== "---") {
    return -1;
  }

  for (let lineIndex = 1; lineIndex < lines.length; lineIndex += 1) {
    const line = lines[lineIndex]?.trim();
    if (line === "---" || line === "...") {
      return lineIndex;
    }
  }

  return -1;
}

function parseAtxHeading(line: string, lineIndex: number): ParsedHeading | null {
  const match = line.match(/^( {0,3})(#{1,6})[ \t]+(.+?)\s*#*\s*$/);
  if (!match) {
    return null;
  }

  return {
    kind: "atx",
    level: match[2].length as HeadingLevel,
    lineIndex,
    rawTitle: match[3].trim(),
  };
}

function parseSetextHeading(
  titleLine: string,
  underlineLine: string,
  lineIndex: number,
): ParsedHeading | null {
  if (!/^\s{0,3}\S.*$/.test(titleLine)) {
    return null;
  }

  const underlineMatch = underlineLine.match(/^\s{0,3}(=+|-+)\s*$/);
  if (!underlineMatch) {
    return null;
  }

  return {
    kind: "setext",
    level: underlineMatch[1][0] === "=" ? 1 : 2,
    lineIndex,
    rawTitle: titleLine.trim(),
  };
}

function updateFenceState(
  line: string,
  activeFence: { character: "`" | "~"; length: number } | null,
): {
  nextFence: { character: "`" | "~"; length: number } | null;
  toggled: boolean;
} {
  const match = line.trimStart().match(/^(`{3,}|~{3,})/);
  if (!match) {
    return {
      nextFence: activeFence,
      toggled: false,
    };
  }

  const marker = match[1];
  const character = marker[0] as "`" | "~";
  const length = marker.length;

  if (!activeFence) {
    return {
      nextFence: { character, length },
      toggled: true,
    };
  }

  if (activeFence.character === character && length >= activeFence.length) {
    return {
      nextFence: null,
      toggled: true,
    };
  }

  return {
    nextFence: activeFence,
    toggled: false,
  };
}

export function rewriteHeadingLine(
  line: string,
  heading: ParsedHeading,
  title: string,
): string {
  if (heading.kind === "setext") {
    return title;
  }

  const indentation = line.match(/^( {0,3})/)?.[1] ?? "";
  return `${indentation}${"#".repeat(heading.level)} ${title}`;
}

export function isHeadingLevel(value: number): value is HeadingLevel {
  return LEVELS.includes(value as HeadingLevel);
}
