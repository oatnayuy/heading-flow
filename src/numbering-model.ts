import type { HeadingLevel } from "./heading-utils";

export const NUMBER_TOKEN = "{{number}}";
export const CURRENT_NUMBER_TOKEN = "{{current}}";
export const PATH_NUMBER_TOKEN = "{{path}}";

export type NumberingFormat =
  | "decimal"
  | "chinese"
  | "upper-alpha"
  | "lower-alpha"
  | "upper-roman"
  | "lower-roman";

export type NumberingSource = "path" | "current";

export interface HeadingNumberingConfig {
  format: NumberingFormat;
  pattern: string;
  source: NumberingSource;
}

export interface HeadingNumberingConfigs
  extends Record<HeadingLevel, HeadingNumberingConfig> {}

export interface NumberingFormatOption {
  label: string;
  value: NumberingFormat;
}

export interface NumberingSourceOption {
  label: string;
  value: NumberingSource;
}

const LEVELS: HeadingLevel[] = [1, 2, 3, 4, 5, 6];
const LEVEL_TOKEN_PATTERN = /\{\{n([1-6])\}\}/g;
const SUPPORTED_TOKEN_PATTERN =
  /\{\{number\}\}|\{\{current\}\}|\{\{path\}\}|\{\{n[1-6]\}\}/;

export const NUMBERING_FORMAT_OPTIONS: NumberingFormatOption[] = [
  { label: "Decimal (1, 2, 3)", value: "decimal" },
  { label: "Chinese (一, 二, 三)", value: "chinese" },
  { label: "Upper Alpha (A, B, C)", value: "upper-alpha" },
  { label: "Lower Alpha (a, b, c)", value: "lower-alpha" },
  { label: "Upper Roman (I, II, III)", value: "upper-roman" },
  { label: "Lower Roman (i, ii, iii)", value: "lower-roman" },
];

export const NUMBERING_SOURCE_OPTIONS: NumberingSourceOption[] = [
  { label: "Full path (1.2.3)", value: "path" },
  { label: "Current level (3)", value: "current" },
];

export function createDefaultNumberingConfigs(): HeadingNumberingConfigs {
  return createNumberingConfigs((level) => ({
    format: "decimal",
    pattern: `${NUMBER_TOKEN} `,
    source: level === 1 ? "current" : "path",
  }));
}

export function createNumberingConfigs(
  factory: (level: HeadingLevel) => HeadingNumberingConfig,
): HeadingNumberingConfigs {
  return {
    1: factory(1),
    2: factory(2),
    3: factory(3),
    4: factory(4),
    5: factory(5),
    6: factory(6),
  };
}

export function sanitizeNumberingConfig(
  config: Partial<HeadingNumberingConfig> | undefined,
  fallback: HeadingNumberingConfig,
): HeadingNumberingConfig {
  return {
    format: isNumberingFormat(config?.format) ? config.format : fallback.format,
    pattern: sanitizeNumberingPattern(config?.pattern, fallback.pattern),
    source: isNumberingSource(config?.source) ? config.source : fallback.source,
  };
}

export function sanitizeNumberingConfigs(
  configs?: Partial<Record<HeadingLevel, Partial<HeadingNumberingConfig>>>,
  fallback: HeadingNumberingConfigs = createDefaultNumberingConfigs(),
): HeadingNumberingConfigs {
  return createNumberingConfigs((level) =>
    sanitizeNumberingConfig(configs?.[level], fallback[level]),
  );
}

export function sanitizeNumberingPattern(
  pattern: string | undefined,
  fallback = `${NUMBER_TOKEN} `,
): string {
  const leadingTrimmed = typeof pattern === "string" ? pattern.trimStart() : "";

  if (
    leadingTrimmed.trim().length === 0 ||
    !SUPPORTED_TOKEN_PATTERN.test(leadingTrimmed)
  ) {
    return fallback;
  }

  return leadingTrimmed;
}

export function renderNumberingPattern(
  config: HeadingNumberingConfig,
  counters: Record<number, number>,
  level: HeadingLevel,
): string {
  const numberValue =
    config.source === "current"
      ? formatCurrentNumber(config, counters, level)
      : formatPathNumber(config, counters, level);

  return config.pattern
    .split(NUMBER_TOKEN)
    .join(numberValue)
    .split(CURRENT_NUMBER_TOKEN)
    .join(formatCurrentNumber(config, counters, level))
    .split(PATH_NUMBER_TOKEN)
    .join(formatPathNumber(config, counters, level))
    .replace(LEVEL_TOKEN_PATTERN, (_match: string, rawLevel: string) =>
      formatNumber(counters[Number(rawLevel)] ?? 0, config.format),
    );
}

export function renderNumberingConfigPreview(
  config: HeadingNumberingConfig,
  level: HeadingLevel,
): string {
  return `${renderNumberingPattern(config, createPreviewCounters(level), level)}Heading`;
}

export function buildNumberingPrefixPattern(
  config: HeadingNumberingConfig,
): string {
  const trailingWhitespaceMatch = config.pattern.match(/\s+$/);
  const corePattern = trailingWhitespaceMatch
    ? config.pattern.slice(0, -trailingWhitespaceMatch[0].length)
    : config.pattern;
  const joinedPattern = tokenizedPatternToRegex(corePattern, config);

  if (!trailingWhitespaceMatch) {
    return `^${joinedPattern}`;
  }

  const trailingWhitespacePattern = patternEndsWithToken(corePattern)
    ? "\\s+"
    : "\\s*";

  return `^${joinedPattern}${trailingWhitespacePattern}`;
}

function tokenizedPatternToRegex(
  pattern: string,
  config: HeadingNumberingConfig,
): string {
  let result = "";
  let index = 0;
  const tokenPattern =
    /\{\{number\}\}|\{\{current\}\}|\{\{path\}\}|\{\{n[1-6]\}\}/g;

  for (const match of pattern.matchAll(tokenPattern)) {
    result += escapeRegExp(pattern.slice(index, match.index));
    result += tokenToRegex(match[0], config);
    index = match.index + match[0].length;
  }

  result += escapeRegExp(pattern.slice(index));
  return result;
}

function tokenToRegex(token: string, config: HeadingNumberingConfig): string {
  if (token === NUMBER_TOKEN) {
    return config.source === "path"
      ? pathNumberPattern(config.format)
      : singleNumberPattern(config.format);
  }

  if (token === PATH_NUMBER_TOKEN) {
    return pathNumberPattern(config.format);
  }

  return singleNumberPattern(config.format);
}

function pathNumberPattern(format: NumberingFormat): string {
  const singlePattern = singleNumberPattern(format);
  return `${singlePattern}(?:\\.${singlePattern})*`;
}

function singleNumberPattern(format: NumberingFormat): string {
  switch (format) {
    case "chinese":
      return "[零〇一二三四五六七八九十百千万两]+";
    case "upper-alpha":
      return "[A-Z]+";
    case "lower-alpha":
      return "[a-z]+";
    case "upper-roman":
      return "[IVXLCDM]+";
    case "lower-roman":
      return "[ivxlcdm]+";
    case "decimal":
    default:
      return "\\d+";
  }
}

export function formatNumber(value: number, format: NumberingFormat): string {
  switch (format) {
    case "chinese":
      return formatChineseNumber(value);
    case "upper-alpha":
      return formatAlphaNumber(value, "upper");
    case "lower-alpha":
      return formatAlphaNumber(value, "lower");
    case "upper-roman":
      return formatRomanNumber(value).toUpperCase();
    case "lower-roman":
      return formatRomanNumber(value).toLowerCase();
    case "decimal":
    default:
      return String(value);
  }
}

function formatCurrentNumber(
  config: HeadingNumberingConfig,
  counters: Record<number, number>,
  level: HeadingLevel,
): string {
  return formatNumber(counters[level] ?? 0, config.format);
}

function formatPathNumber(
  config: HeadingNumberingConfig,
  counters: Record<number, number>,
  level: HeadingLevel,
): string {
  return LEVELS.slice(0, level)
    .map((currentLevel) => counters[currentLevel] ?? 0)
    .filter((value) => value > 0)
    .map((value) => formatNumber(value, config.format))
    .join(".");
}

function formatAlphaNumber(value: number, casing: "upper" | "lower"): string {
  if (value <= 0) {
    return String(value);
  }

  let current = value;
  let result = "";

  while (current > 0) {
    current -= 1;
    result = String.fromCharCode(65 + (current % 26)) + result;
    current = Math.floor(current / 26);
  }

  return casing === "lower" ? result.toLowerCase() : result;
}

function formatRomanNumber(value: number): string {
  if (value <= 0 || value >= 4000) {
    return String(value);
  }

  const numerals: Array<[number, string]> = [
    [1000, "M"],
    [900, "CM"],
    [500, "D"],
    [400, "CD"],
    [100, "C"],
    [90, "XC"],
    [50, "L"],
    [40, "XL"],
    [10, "X"],
    [9, "IX"],
    [5, "V"],
    [4, "IV"],
    [1, "I"],
  ];
  let remaining = value;
  let result = "";

  for (const [number, numeral] of numerals) {
    while (remaining >= number) {
      result += numeral;
      remaining -= number;
    }
  }

  return result;
}

function formatChineseNumber(value: number): string {
  if (value <= 0 || value >= 10000) {
    return String(value);
  }

  const digits = ["", "一", "二", "三", "四", "五", "六", "七", "八", "九"];
  const units = ["", "十", "百", "千"];
  const rawDigits = String(value).split("").map(Number);
  let result = "";
  let pendingZero = false;

  rawDigits.forEach((digit, index) => {
    const unitIndex = rawDigits.length - index - 1;
    if (digit === 0) {
      pendingZero = result.length > 0 && unitIndex > 0;
      return;
    }

    if (pendingZero) {
      result += "零";
      pendingZero = false;
    }

    result += `${digits[digit]}${units[unitIndex]}`;
  });

  return result.startsWith("一十") ? result.slice(1) : result;
}

function createPreviewCounters(level: HeadingLevel): Record<number, number> {
  return {
    1: level >= 1 ? 1 : 0,
    2: level >= 2 ? 1 : 0,
    3: level >= 3 ? 1 : 0,
    4: level >= 4 ? 1 : 0,
    5: level >= 5 ? 1 : 0,
    6: level >= 6 ? 1 : 0,
  };
}

function isNumberingFormat(value: unknown): value is NumberingFormat {
  return NUMBERING_FORMAT_OPTIONS.some((option) => option.value === value);
}

function isNumberingSource(value: unknown): value is NumberingSource {
  return NUMBERING_SOURCE_OPTIONS.some((option) => option.value === value);
}

function patternEndsWithToken(pattern: string): boolean {
  return (
    pattern.endsWith(NUMBER_TOKEN) ||
    pattern.endsWith(CURRENT_NUMBER_TOKEN) ||
    pattern.endsWith(PATH_NUMBER_TOKEN) ||
    /\{\{n[1-6]\}\}$/.test(pattern)
  );
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
