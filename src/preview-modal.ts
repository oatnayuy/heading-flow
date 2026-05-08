import {
  App,
  ButtonComponent,
  DropdownComponent,
  Modal,
  Notice,
  TextComponent,
  ToggleComponent,
} from "obsidian";

import {
  CustomHeadingCleanupRule,
  HeadingCleanupRuleLevel,
  HeadingLevel,
  HeadingToolsSettings,
} from "./heading-utils";
import { buildCustomCleanupRules } from "./cleanup-rules";
import { normalizeSettings } from "./settings-data";

const LEVEL_OPTIONS: Array<{ label: string; value: HeadingCleanupRuleLevel }> = [
  { label: "All levels", value: "all" },
  { label: "H1", value: 1 },
  { label: "H2", value: 2 },
  { label: "H3", value: 3 },
  { label: "H4", value: 4 },
  { label: "H5", value: 5 },
  { label: "H6", value: 6 },
];

export interface CleanupRulesModalOptions {
  initialSettings: HeadingToolsSettings;
  onSaveSettings: (nextSettings: HeadingToolsSettings) => Promise<void>;
}

export class CleanupRulesModal extends Modal {
  private summaryEl!: HTMLDivElement;
  private workingCustomRules: CustomHeadingCleanupRule[];
  private workingSettings: HeadingToolsSettings;

  constructor(
    app: App,
    private readonly options: CleanupRulesModalOptions,
  ) {
    super(app);
    this.workingSettings = options.initialSettings;
    this.workingCustomRules = options.initialSettings.customCleanupRules.map((rule) => ({
      ...rule,
    }));
  }

  override onOpen(): void {
    this.setTitle("Advanced Cleanup Regex Rules");
    this.modalEl.addClass("heading-flow-modal");
    this.render();
  }

  override onClose(): void {
    this.contentEl.empty();
  }

  private render(): void {
    this.contentEl.empty();

    this.summaryEl = this.contentEl.createDiv({
      cls: "heading-flow-modal-summary",
    });
    this.renderSummary();

    const rulesSection = this.contentEl.createDiv({
      cls: "heading-flow-modal-section",
    });
    rulesSection.createEl("h3", { text: "Custom cleanup rules" });
    rulesSection.createEl("p", {
      cls: "heading-flow-modal-help",
      text: "These rules are only used by Remove Heading Numbering when Regex rules mode is selected. Rules match the beginning of each heading title, and the first matching rule wins.",
    });

    const ruleListEl = rulesSection.createDiv({
      cls: "heading-flow-rule-list",
    });

    if (this.workingCustomRules.length === 0) {
      ruleListEl.createEl("p", {
        cls: "heading-flow-empty-state",
        text: "No regex rules yet. Add one for unusual or dirty heading prefixes that numbering styles cannot describe cleanly.",
      });
    } else {
      for (const rule of this.workingCustomRules) {
        this.renderCustomRule(ruleListEl, rule);
      }
    }

    const ruleActionsEl = rulesSection.createDiv({
      cls: "heading-flow-rule-actions",
    });
    new ButtonComponent(ruleActionsEl)
      .setButtonText("Add Rule")
      .onClick(() => {
        this.workingCustomRules = [
          ...this.workingCustomRules,
          createEditableRule(this.workingCustomRules.length + 1),
        ];
        this.render();
      });
    new ButtonComponent(ruleActionsEl)
      .setButtonText("Save Rules")
      .setCta()
      .onClick(async () => {
        await this.saveRulesOnly();
      });

  }

  private renderSummary(): void {
    this.summaryEl.empty();
    const normalizedRules = normalizeSettings({
      ...this.workingSettings,
      customCleanupRules: this.workingCustomRules,
    }).customCleanupRules;
    const counts = [
      `Regex rules: ${normalizedRules.length}`,
      `Enabled: ${normalizedRules.filter((rule) => rule.enabled).length}`,
    ];

    for (const item of counts) {
      this.summaryEl.createSpan({
        cls: "heading-flow-summary-pill",
        text: item,
      });
    }
  }

  private renderCustomRule(
    parentEl: HTMLElement,
    rule: CustomHeadingCleanupRule,
  ): void {
    const ruleEl = parentEl.createDiv({
      cls: "heading-flow-rule-card",
    });

    const topRowEl = ruleEl.createDiv({
      cls: "heading-flow-rule-row",
    });
    const nameWrapEl = topRowEl.createDiv({
      cls: "heading-flow-rule-field heading-flow-rule-field-name",
    });
    nameWrapEl.createEl("label", { text: "Rule name" });
    new TextComponent(nameWrapEl).setValue(rule.name).onChange((value) => {
      this.updateRule(
        rule.id,
        {
          name: value,
        },
        false,
      );
    });

    const levelWrapEl = topRowEl.createDiv({
      cls: "heading-flow-rule-field heading-flow-rule-field-level",
    });
    levelWrapEl.createEl("label", { text: "Level" });
    const dropdown = new DropdownComponent(levelWrapEl);
    for (const option of LEVEL_OPTIONS) {
      dropdown.addOption(String(option.value), option.label);
    }
    dropdown.setValue(String(rule.level)).onChange((value) => {
      this.updateRule(
        rule.id,
        {
          level: value === "all" ? "all" : (Number(value) as HeadingLevel),
        },
        false,
      );
    });

    const regexRowEl = ruleEl.createDiv({
      cls: "heading-flow-rule-row",
    });
    const regexWrapEl = regexRowEl.createDiv({
      cls: "heading-flow-rule-field heading-flow-rule-field-regex",
    });
    regexWrapEl.createEl("label", { text: "Regex" });
    new TextComponent(regexWrapEl).setValue(rule.pattern).onChange((value) => {
      this.updateRule(
        rule.id,
        {
          pattern: value,
        },
        false,
      );
    });

    const toggleWrapEl = regexRowEl.createDiv({
      cls: "heading-flow-rule-field heading-flow-rule-field-toggle",
    });
    toggleWrapEl.createEl("label", { text: "Enabled" });
    new ToggleComponent(toggleWrapEl).setValue(rule.enabled).onChange((value) => {
      this.updateRule(
        rule.id,
        {
          enabled: value,
        },
        false,
      );
    });

    new ButtonComponent(regexRowEl)
      .setButtonText("Remove")
      .setWarning()
      .onClick(() => {
        this.workingCustomRules = this.workingCustomRules.filter(
          (candidate) => candidate.id !== rule.id,
        );
        this.render();
      });

    const normalizedSettings = normalizeSettings({
      ...this.workingSettings,
      customCleanupRules: this.workingCustomRules,
    });
    const matchedRule = buildCustomCleanupRules(
      normalizedSettings.customCleanupRules,
    ).find((candidate) => candidate.id === rule.id);

    if (matchedRule?.error) {
      ruleEl.createEl("p", {
        cls: "heading-flow-rule-error",
        text: `Invalid regex: ${matchedRule.error}`,
      });
    }
  }

  private updateRule(
    ruleId: string,
    patch: Partial<CustomHeadingCleanupRule>,
    rerenderWholeModal = true,
  ): void {
    this.workingCustomRules = this.workingCustomRules.map((rule) =>
      rule.id === ruleId ? { ...rule, ...patch } : rule,
    );
    if (rerenderWholeModal) {
      this.render();
      return;
    }

    this.renderSummary();
  }

  private async saveRulesOnly(): Promise<void> {
    const normalizedSettings = normalizeSettings({
      ...this.workingSettings,
      customCleanupRules: this.workingCustomRules,
    });
    await this.options.onSaveSettings(normalizedSettings);
    this.workingSettings = normalizedSettings;
    this.workingCustomRules = normalizedSettings.customCleanupRules.map((rule) => ({
      ...rule,
    }));
    this.render();
    new Notice(`Saved ${this.workingCustomRules.length} custom cleanup rule${this.workingCustomRules.length === 1 ? "" : "s"}.`);
  }
}

function createEditableRule(index: number): CustomHeadingCleanupRule {
  return {
    enabled: true,
    id: `draft-${Date.now()}-${index}`,
    level: "all",
    name: `Custom Rule ${index}`,
    pattern: "",
  };
}
