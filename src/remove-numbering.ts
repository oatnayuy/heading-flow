import {
  HeadingToolsSettings,
  ParsedHeading,
  parseHeadings,
  rewriteHeadingLine,
} from "./heading-utils";
import {
  EffectiveCleanupRule,
  buildCustomCleanupRules,
  buildTemplateCleanupRules,
  matchHeadingCleanup,
} from "./cleanup-rules";

export type HeadingNumberRemovalMode = "numbering-style" | "regex-rules";

export interface HeadingNumberRemovalOptions {
  mode?: HeadingNumberRemovalMode;
}

export interface HeadingNumberRemovalPreviewRow {
  cleanedTitle: string;
  finalLine: string;
  finalTitle: string;
  heading: ParsedHeading;
  level: ParsedHeading["level"];
  matchedRuleName: string | null;
  matchedRuleSource: "custom" | "template" | null;
  originalLine: string;
  originalTitle: string;
  removedPrefix: string;
  willChange: boolean;
}

export interface HeadingNumberRemovalPreview {
  changed: boolean;
  changedHeadingCount: number;
  content: string;
  headingCount: number;
  rows: HeadingNumberRemovalPreviewRow[];
}

export interface RemoveNumberingResult {
  changed: boolean;
  changedHeadingCount: number;
  content: string;
  headingCount: number;
}

export function buildHeadingNumberRemovalPreview(
  content: string,
  settings: HeadingToolsSettings,
  options: HeadingNumberRemovalOptions = {},
): HeadingNumberRemovalPreview {
  const headings = parseHeadings(content);
  if (headings.length === 0) {
    return {
      changed: false,
      changedHeadingCount: 0,
      content,
      headingCount: 0,
      rows: [],
    };
  }

  const lines = content.split(/\r?\n/);
  const previewLines = [...lines];
  const rules = buildRemovalCleanupRules(
    settings,
    options.mode ?? "numbering-style",
  );
  const rows: HeadingNumberRemovalPreviewRow[] = [];
  let changed = false;
  let changedHeadingCount = 0;

  for (const heading of headings) {
    const match = matchHeadingCleanup(heading.rawTitle, heading.level, rules);
    const originalLine = lines[heading.lineIndex];
    const finalLine = rewriteHeadingLine(originalLine, heading, match.cleanedTitle);
    const willChange = finalLine !== originalLine;

    if (willChange) {
      previewLines[heading.lineIndex] = finalLine;
      changed = true;
      changedHeadingCount += 1;
    }

    rows.push({
      cleanedTitle: match.cleanedTitle,
      finalLine,
      finalTitle: match.cleanedTitle,
      heading,
      level: heading.level,
      matchedRuleName: match.rule?.name ?? null,
      matchedRuleSource: match.rule?.source ?? null,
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
    rows,
  };
}

export function removeHeadingNumbering(
  content: string,
  settings: HeadingToolsSettings,
  options: HeadingNumberRemovalOptions = {},
): RemoveNumberingResult {
  const preview = buildHeadingNumberRemovalPreview(content, settings, options);

  return {
    changed: preview.changed,
    changedHeadingCount: preview.changedHeadingCount,
    content: preview.content,
    headingCount: preview.headingCount,
  };
}

function buildRemovalCleanupRules(
  settings: HeadingToolsSettings,
  mode: HeadingNumberRemovalMode,
): EffectiveCleanupRule[] {
  if (mode === "regex-rules") {
    return buildCustomCleanupRules(settings.customCleanupRules);
  }

  return buildTemplateCleanupRules(settings.currentHeadingStyleConfigs);
}

function preserveTrailingNewline(original: string, updated: string): string {
  return original.endsWith("\n") ? `${updated}\n` : updated;
}
