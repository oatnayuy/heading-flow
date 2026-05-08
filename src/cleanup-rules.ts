import {
  CustomHeadingCleanupRule,
  HeadingCleanupRuleLevel,
  HeadingLevel,
  isHeadingLevel,
} from "./heading-utils";
import {
  HeadingNumberingConfigs,
  buildNumberingPrefixPattern,
  sanitizeNumberingConfigs,
} from "./numbering-model";

export type CleanupRuleSource = "custom" | "template";

export interface EffectiveCleanupRule {
  enabled: boolean;
  error: string | null;
  id: string;
  level: HeadingCleanupRuleLevel;
  name: string;
  pattern: string;
  readonly: boolean;
  regex: RegExp | null;
  source: CleanupRuleSource;
}

export interface CleanupMatchResult {
  cleanedTitle: string;
  removedPrefix: string;
  rule: EffectiveCleanupRule | null;
}

export function sanitizeCustomCleanupRules(
  rules?: Partial<CustomHeadingCleanupRule>[],
): CustomHeadingCleanupRule[] {
  return (rules ?? [])
    .map((rule, index) => {
      const pattern = typeof rule.pattern === "string" ? rule.pattern.trim() : "";
      if (pattern.length === 0) {
        return null;
      }

      const rawName = typeof rule.name === "string" ? rule.name.trim() : "";
      const level = isHeadingLevel(rule.level as number) ? rule.level : "all";

      return {
        enabled: rule.enabled !== false,
        id:
          typeof rule.id === "string" && rule.id.trim().length > 0
            ? rule.id.trim()
            : `custom-${index + 1}`,
        level,
        name: rawName.length > 0 ? rawName : `Custom Rule ${index + 1}`,
        pattern,
      };
    })
    .filter((rule): rule is CustomHeadingCleanupRule => rule !== null);
}

export function buildCustomCleanupRules(
  customRules: CustomHeadingCleanupRule[],
): EffectiveCleanupRule[] {
  return customRules.map((rule) =>
    compileRule({
      ...rule,
      readonly: false,
      source: "custom",
    }),
  );
}

export function matchHeadingCleanup(
  title: string,
  level: HeadingLevel,
  rules: EffectiveCleanupRule[],
): CleanupMatchResult {
  const trimmedTitle = title.trim();

  for (const rule of rules) {
    if (!rule.enabled || !rule.regex || !matchesRuleLevel(rule.level, level)) {
      continue;
    }

    const match = trimmedTitle.match(rule.regex);
    if (!match || !match[0]) {
      continue;
    }

    return {
      cleanedTitle: trimmedTitle.slice(match[0].length).trim(),
      removedPrefix: match[0],
      rule,
    };
  }

  return {
    cleanedTitle: trimmedTitle,
    removedPrefix: "",
    rule: null,
  };
}

export function buildTemplateCleanupRules(
  numberingConfigs: HeadingNumberingConfigs,
): EffectiveCleanupRule[] {
  const safeConfigs = sanitizeNumberingConfigs(numberingConfigs);

  return (Object.entries(safeConfigs) as Array<
    [string, HeadingNumberingConfigs[HeadingLevel]]
  >).map(
    ([level, config]) =>
      compileRule({
        enabled: true,
        id: `template-${level}`,
        level: Number(level) as HeadingLevel,
        name: `H${level} pattern`,
        pattern: buildNumberingPrefixPattern(config),
        readonly: true,
        source: "template",
      }),
  );
}

function compileRule(
  rule: Omit<EffectiveCleanupRule, "error" | "regex">,
): EffectiveCleanupRule {
  const pattern = ensureAnchoredPattern(rule.pattern);

  try {
    return {
      ...rule,
      error: null,
      pattern,
      regex: new RegExp(pattern),
    };
  } catch (error) {
    return {
      ...rule,
      error: error instanceof Error ? error.message : "Invalid regular expression",
      pattern,
      regex: null,
    };
  }
}

function ensureAnchoredPattern(pattern: string): string {
  return pattern.startsWith("^") ? pattern : `^${pattern}`;
}

function matchesRuleLevel(
  ruleLevel: HeadingCleanupRuleLevel,
  headingLevel: HeadingLevel,
): boolean {
  return ruleLevel === "all" || ruleLevel === headingLevel;
}
