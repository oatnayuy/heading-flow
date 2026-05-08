import {
  HeadingToolsSettings,
  ParsedHeading,
  createEmptyHeadingCounts,
  parseHeadings,
  rewriteHeadingLine,
} from "./heading-utils";
import { buildTemplateCleanupRules, matchHeadingCleanup } from "./cleanup-rules";
import { renderNumberingPattern } from "./numbering-model";

export interface HeadingRenumberPreviewRow {
  cleanedTitle: string;
  finalLine: string;
  finalTitle: string;
  heading: ParsedHeading;
  level: ParsedHeading["level"];
  matchedRuleName: string | null;
  matchedRuleSource: "custom" | "template" | null;
  numbering: string;
  originalLine: string;
  originalTitle: string;
  removedPrefix: string;
  willChange: boolean;
}

export interface HeadingRenumberPreview {
  changed: boolean;
  changedHeadingCount: number;
  content: string;
  headingCount: number;
  replacedHeadingCount: number;
  rows: HeadingRenumberPreviewRow[];
}

export interface RenumberResult {
  changed: boolean;
  changedHeadingCount: number;
  content: string;
  headingCount: number;
  replacedHeadingCount: number;
}

export function buildHeadingRenumberPreview(
  content: string,
  settings: HeadingToolsSettings,
): HeadingRenumberPreview {
  const headings = parseHeadings(content);
  if (headings.length === 0) {
    return {
      changed: false,
      changedHeadingCount: 0,
      content,
      headingCount: 0,
      replacedHeadingCount: 0,
      rows: [],
    };
  }

  const lines = content.split(/\r?\n/);
  const counters = createEmptyHeadingCounts();
  const rules = buildTemplateCleanupRules(settings.currentHeadingStyleConfigs);
  const previewLines = [...lines];
  const rows: HeadingRenumberPreviewRow[] = [];
  let changed = false;
  let changedHeadingCount = 0;
  let replacedHeadingCount = 0;

  for (const heading of headings) {
    counters[heading.level] += 1;
    resetDeeperCounters(counters, heading.level);

    const numberingPrefix = renderNumberingPattern(
      settings.numberingConfigs[heading.level],
      counters,
      heading.level,
    );
    const match = settings.removeExistingNumberingBeforeRenumber
      ? matchHeadingCleanup(heading.rawTitle, heading.level, rules)
      : {
          cleanedTitle: heading.rawTitle.trim(),
          removedPrefix: "",
          rule: null,
        };
    const finalTitle = `${numberingPrefix}${match.cleanedTitle}`.trim();
    const originalLine = lines[heading.lineIndex];
    const finalLine = rewriteHeadingLine(originalLine, heading, finalTitle);
    const willChange = finalLine !== originalLine;

    if (match.rule) {
      replacedHeadingCount += 1;
    }

    if (willChange) {
      previewLines[heading.lineIndex] = finalLine;
      changed = true;
      changedHeadingCount += 1;
    }

    rows.push({
      cleanedTitle: match.cleanedTitle,
      finalLine,
      finalTitle,
      heading,
      level: heading.level,
      matchedRuleName: match.rule?.name ?? null,
      matchedRuleSource: match.rule?.source ?? null,
      numbering: numberingPrefix.trim(),
      originalLine,
      originalTitle: heading.rawTitle,
      removedPrefix: match.removedPrefix,
      willChange,
    });
  }

  return {
    changed,
    changedHeadingCount,
    content: preserveTrailingNewline(content, previewLines.join("\n")),
    headingCount: headings.length,
    replacedHeadingCount,
    rows,
  };
}

export function renumberHeadings(
  content: string,
  settings: HeadingToolsSettings,
): RenumberResult {
  const preview = buildHeadingRenumberPreview(content, settings);

  return {
    changed: preview.changed,
    changedHeadingCount: preview.changedHeadingCount,
    content: preview.content,
    headingCount: preview.headingCount,
    replacedHeadingCount: preview.replacedHeadingCount,
  };
}

function preserveTrailingNewline(original: string, updated: string): string {
  return original.endsWith("\n") ? `${updated}\n` : updated;
}

function resetDeeperCounters(
  counters: Record<number, number>,
  level: number,
): void {
  for (let currentLevel = level + 1; currentLevel <= 6; currentLevel += 1) {
    counters[currentLevel] = 0;
  }
}
