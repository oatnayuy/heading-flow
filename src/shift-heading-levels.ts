import {
  HeadingLevel,
  HeadingToolsSettings,
  ParsedHeading,
  parseHeadings,
} from "./heading-utils";
import { buildHeadingRenumberPreview } from "./renumber-preview";

export type HeadingLevelShiftDirection = "promote" | "demote";

export interface HeadingLevelShiftOptions {
  direction: HeadingLevelShiftDirection;
  endLevel: HeadingLevel;
  renumberAfterShift: boolean;
  startLevel: HeadingLevel;
}

export interface HeadingLevelShiftPreviewRow {
  finalLevel: HeadingLevel;
  finalTitle: string;
  originalLevel: HeadingLevel;
  originalTitle: string;
  willChange: boolean;
}

export interface HeadingLevelShiftPreview {
  changed: boolean;
  changedHeadingCount: number;
  content: string;
  headingCount: number;
  rows: HeadingLevelShiftPreviewRow[];
  shiftedHeadingCount: number;
}

export interface HeadingLevelShiftResult {
  changed: boolean;
  changedHeadingCount: number;
  content: string;
  headingCount: number;
  shiftedHeadingCount: number;
}

interface ShiftedHeadingStructure {
  content: string;
  headings: ParsedHeading[];
  rows: HeadingLevelShiftPreviewRow[];
  shiftedHeadingCount: number;
}

export function buildHeadingLevelShiftPreview(
  content: string,
  settings: HeadingToolsSettings,
  options: HeadingLevelShiftOptions,
): HeadingLevelShiftPreview {
  const shifted = buildShiftedHeadingStructure(content, options);
  if (shifted.headings.length === 0) {
    return {
      changed: false,
      changedHeadingCount: 0,
      content,
      headingCount: 0,
      rows: [],
      shiftedHeadingCount: 0,
    };
  }

  if (!options.renumberAfterShift) {
    return {
      changed: shifted.rows.some((row) => row.willChange),
      changedHeadingCount: shifted.rows.filter((row) => row.willChange).length,
      content: shifted.content,
      headingCount: shifted.headings.length,
      rows: shifted.rows,
      shiftedHeadingCount: shifted.shiftedHeadingCount,
    };
  }

  const renumberPreview = buildHeadingRenumberPreview(shifted.content, settings);
  const rows = shifted.headings.map((heading, index) => {
    const renumberRow = renumberPreview.rows[index];
    const finalLevel = renumberRow?.level ?? shifted.rows[index].finalLevel;
    const finalTitle = renumberRow?.finalTitle ?? shifted.rows[index].finalTitle;

    return {
      finalLevel,
      finalTitle,
      originalLevel: heading.level,
      originalTitle: heading.rawTitle,
      willChange: heading.level !== finalLevel || heading.rawTitle !== finalTitle,
    };
  });

  return {
    changed: rows.some((row) => row.willChange),
    changedHeadingCount: rows.filter((row) => row.willChange).length,
    content: renumberPreview.content,
    headingCount: shifted.headings.length,
    rows,
    shiftedHeadingCount: shifted.shiftedHeadingCount,
  };
}

export function shiftHeadingLevels(
  content: string,
  settings: HeadingToolsSettings,
  options: HeadingLevelShiftOptions,
): HeadingLevelShiftResult {
  const preview = buildHeadingLevelShiftPreview(content, settings, options);

  return {
    changed: preview.changed,
    changedHeadingCount: preview.changedHeadingCount,
    content: preview.content,
    headingCount: preview.headingCount,
    shiftedHeadingCount: preview.shiftedHeadingCount,
  };
}

function buildShiftedHeadingStructure(
  content: string,
  options: HeadingLevelShiftOptions,
): ShiftedHeadingStructure {
  const headings = parseHeadings(content);
  const lines: Array<string | null> = content.split(/\r?\n/);
  const rows: HeadingLevelShiftPreviewRow[] = [];
  let shiftedHeadingCount = 0;

  for (const heading of headings) {
    const finalLevel = getShiftedLevel(heading.level, options);
    const willShift = finalLevel !== heading.level;
    if (willShift) {
      shiftedHeadingCount += 1;
      rewriteHeadingLevel(lines, heading, finalLevel);
    }

    rows.push({
      finalLevel,
      finalTitle: heading.rawTitle,
      originalLevel: heading.level,
      originalTitle: heading.rawTitle,
      willChange: willShift,
    });
  }

  return {
    content: preserveTrailingNewline(
      content,
      lines.filter((line): line is string => line !== null).join("\n"),
    ),
    headings,
    rows,
    shiftedHeadingCount,
  };
}

function getShiftedLevel(
  level: HeadingLevel,
  options: HeadingLevelShiftOptions,
): HeadingLevel {
  if (level < options.startLevel || level > options.endLevel) {
    return level;
  }

  if (options.direction === "promote") {
    return level === 1 ? level : ((level - 1) as HeadingLevel);
  }

  return level === 6 ? level : ((level + 1) as HeadingLevel);
}

function rewriteHeadingLevel(
  lines: Array<string | null>,
  heading: ParsedHeading,
  finalLevel: HeadingLevel,
): void {
  const originalLine = lines[heading.lineIndex] ?? "";

  if (heading.kind === "atx") {
    const indent = originalLine.match(/^( {0,3})/)?.[1] ?? "";
    lines[heading.lineIndex] =
      `${indent}${"#".repeat(finalLevel)} ${heading.rawTitle}`;
    return;
  }

  if (finalLevel <= 2) {
    lines[heading.lineIndex] = heading.rawTitle;
    lines[heading.lineIndex + 1] = buildSetextUnderline(
      lines[heading.lineIndex + 1] ?? "",
      finalLevel,
    );
    return;
  }

  lines[heading.lineIndex] = `${"#".repeat(finalLevel)} ${heading.rawTitle}`;
  lines[heading.lineIndex + 1] = null;
}

function buildSetextUnderline(
  originalUnderline: string,
  level: HeadingLevel,
): string {
  const underline = level === 1 ? "=" : "-";
  const length = Math.max(3, originalUnderline.trim().length);
  return underline.repeat(length);
}

function preserveTrailingNewline(original: string, updated: string): string {
  return original.endsWith("\n") ? `${updated}\n` : updated;
}
