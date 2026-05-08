import {
  App,
  ButtonComponent,
  DropdownComponent,
  Modal,
  Setting,
} from "obsidian";

import {
  DEFAULT_SETTINGS,
  HeadingLevel,
  HeadingToolsSettings,
} from "./heading-utils";
import {
  HeadingActionScope,
  HeadingBatchPreview,
  HeadingBatchSource,
  buildHeadingBatchPreview,
} from "./batch-preview";
import {
  HeadingNumberingConfig,
  HeadingNumberingConfigs,
  NUMBERING_FORMAT_OPTIONS,
  NUMBERING_SOURCE_OPTIONS,
  renderNumberingConfigPreview,
} from "./numbering-model";
import { buildCompactPreviewRows } from "./preview-layout";
import {
  HeadingNumberRemovalMode,
  HeadingNumberRemovalPreview,
  buildHeadingNumberRemovalPreview,
} from "./remove-numbering";
import {
  CUSTOM_NUMBERING_PRESET_ID,
  CUSTOM_NUMBERING_PRESET_LABEL,
  NUMBERING_PRESETS,
  getPresetBackedConfigs,
} from "./numbering-presets";
import {
  HeadingRenumberPreview,
  buildHeadingRenumberPreview,
} from "./renumber-preview";
import { normalizeSettings } from "./settings-data";

const LEVELS: HeadingLevel[] = [1, 2, 3, 4, 5, 6];

interface PreviewLikeRow {
  finalTitle: string;
  level: number;
  originalTitle: string;
  willChange: boolean;
}

interface PreviewLike {
  changedHeadingCount: number;
  content: string;
  headingCount: number;
  rows: PreviewLikeRow[];
}

interface BaseActionModalOptions<TPreview extends PreviewLike> {
  initialSettings: HeadingToolsSettings;
  onApplyBatch: (preview: HeadingBatchPreview<TPreview>) => Promise<void>;
  readBatchSources: (
    scope: HeadingActionScope,
    includeSubfolders: boolean,
  ) => Promise<HeadingBatchSource[]>;
}

interface NumberingConfigSectionOptions {
  defaultConfigs: HeadingNumberingConfigs;
  getPresetId: () => string;
  getConfigs: () => HeadingNumberingConfigs;
  presetDescription: string;
  presetName: string;
  sectionDescription: string;
  sectionTitle: string;
  setState: (nextPresetId: string, nextConfigs: HeadingNumberingConfigs) => void;
  patternDescription: (level: HeadingLevel) => string;
}

abstract class BaseHeadingActionModal<
  TPreview extends PreviewLike,
> extends Modal {
  private applyButton!: ButtonComponent;
  protected batchPreview: HeadingBatchPreview<TPreview> | null = null;
  private includeSubfolders = true;
  private previewContentEl!: HTMLDivElement;
  private actionScope: HeadingActionScope = "current-file";
  private sources: HeadingBatchSource[] = [];
  private summaryEl!: HTMLDivElement;

  constructor(
    app: App,
    protected readonly options: BaseActionModalOptions<TPreview>,
  ) {
    super(app);
  }

  protected abstract buildPreview(
    content: string,
    settings: HeadingToolsSettings,
  ): TPreview;
  protected abstract buildWorkingSettings(): HeadingToolsSettings;
  protected abstract getApplyButtonText(): string;
  protected abstract getEmptyChangeText(): string;
  protected abstract getEmptyHeadingText(): string;
  protected abstract getModalTitle(): string;
  protected abstract renderConfigurationSections(parentEl: HTMLElement): void;
  protected preparePreviewState(): void {}

  override async onOpen(): Promise<void> {
    this.setTitle(this.getModalTitle());
    this.modalEl.addClass("heading-flow-modal");
    await this.reloadSources();
    this.render();
  }

  override onClose(): void {
    this.contentEl.empty();
  }

  protected refreshPreviewState(): void {
    this.recomputePreview();
    this.renderSummary();
    this.renderPreview();
    this.updateApplyButton();
  }

  protected rerenderModal(): void {
    this.render();
  }

  private async reloadSourcesAndRender(): Promise<void> {
    await this.reloadSources();
    this.render();
  }

  protected renderNumberingConfigSection(
    parentEl: HTMLElement,
    options: NumberingConfigSectionOptions,
  ): void {
    parentEl.createEl("h3", { text: options.sectionTitle });
    parentEl.createEl("p", {
      cls: "heading-flow-modal-help",
      text: options.sectionDescription,
    });

    let selectedPresetId = options.getPresetId();
    let draftConfigs = cloneNumberingConfigs(options.getConfigs());
    let presetDropdown: DropdownComponent | null = null;
    const formatDropdowns: Partial<Record<HeadingLevel, DropdownComponent>> = {};
    const sourceDropdowns: Partial<Record<HeadingLevel, DropdownComponent>> = {};
    const previewEls: Partial<Record<HeadingLevel, HTMLDivElement>> = {};

    const refreshControls = (): void => {
      for (const level of LEVELS) {
        formatDropdowns[level]?.setValue(draftConfigs[level].format);
        sourceDropdowns[level]?.setValue(draftConfigs[level].source);
        updateNumberingPreview(previewEls[level], draftConfigs[level], level);
      }
    };

    const setCustomConfig = (
      level: HeadingLevel,
      patch: Partial<HeadingNumberingConfig>,
    ): void => {
      draftConfigs = {
        ...draftConfigs,
        [level]: {
          ...draftConfigs[level],
          ...patch,
        },
      };
      selectedPresetId = CUSTOM_NUMBERING_PRESET_ID;
      if (presetDropdown) {
        presetDropdown.selectEl.value = CUSTOM_NUMBERING_PRESET_ID;
      }
      options.setState(CUSTOM_NUMBERING_PRESET_ID, draftConfigs);
      updateNumberingPreview(previewEls[level], draftConfigs[level], level);
      this.refreshPreviewState();
    };

    const presetSetting = new Setting(parentEl)
      .setName(options.presetName)
      .setDesc(options.presetDescription);
    presetSetting.settingEl.addClass("heading-flow-preset-setting");
    presetSetting
      .addDropdown((dropdown) => {
        presetDropdown = dropdown;
        dropdown.addOption(
          CUSTOM_NUMBERING_PRESET_ID,
          CUSTOM_NUMBERING_PRESET_LABEL,
        );
        for (const preset of NUMBERING_PRESETS) {
          dropdown.addOption(preset.id, preset.label);
        }
        dropdown
          .setValue(selectedPresetId)
          .onChange((value) => {
            selectedPresetId = value;
            if (selectedPresetId === CUSTOM_NUMBERING_PRESET_ID) {
              options.setState(
                selectedPresetId,
                cloneNumberingConfigs(options.getConfigs()),
              );
              this.refreshPreviewState();
              return;
            }

            draftConfigs = cloneNumberingConfigs(
              getPresetBackedConfigs(selectedPresetId),
            );
            options.setState(selectedPresetId, draftConfigs);
            refreshControls();
            this.rerenderModal();
          });
      });

    for (const level of LEVELS) {
      const configSetting = new Setting(parentEl)
        .setName(`H${level} numbering`)
        .setDesc(options.patternDescription(level));
      configSetting.settingEl.addClass("heading-flow-numbering-setting");
      previewEls[level] = configSetting.descEl.createDiv({
        cls: "heading-flow-numbering-preview",
      });
      updateNumberingPreview(previewEls[level], draftConfigs[level], level);

      configSetting.addDropdown((dropdown) => {
        formatDropdowns[level] = dropdown;
        for (const option of NUMBERING_FORMAT_OPTIONS) {
          dropdown.addOption(option.value, option.label);
        }
        dropdown.setValue(draftConfigs[level].format).onChange((value) => {
          setCustomConfig(level, {
            format: value as HeadingNumberingConfig["format"],
          });
        });
      });

      configSetting.addDropdown((dropdown) => {
        sourceDropdowns[level] = dropdown;
        for (const option of NUMBERING_SOURCE_OPTIONS) {
          dropdown.addOption(option.value, option.label);
        }
        dropdown.setValue(draftConfigs[level].source).onChange((value) => {
          setCustomConfig(level, {
            source: value as HeadingNumberingConfig["source"],
          });
        });
      });

      configSetting.addText((text) => {
        text
          .setPlaceholder(options.defaultConfigs[level].pattern)
          .setValue(draftConfigs[level].pattern)
          .onChange((value) => {
            setCustomConfig(level, {
              pattern: value,
            });
          });
      });
    }
  }

  private recomputePreview(): void {
    this.preparePreviewState();
    this.batchPreview = buildHeadingBatchPreview(
      this.sources,
      (content) => this.buildPreview(content, this.buildWorkingSettings()),
    );
  }

  private async reloadSources(): Promise<void> {
    this.sources = await this.options.readBatchSources(
      this.actionScope,
      this.includeSubfolders,
    );
  }

  private render(): void {
    this.recomputePreview();
    this.contentEl.empty();

    this.summaryEl = this.contentEl.createDiv({
      cls: "heading-flow-modal-summary",
    });
    this.renderSummary();

    this.renderScopeSection(this.contentEl);
    this.renderConfigurationSections(this.contentEl);

    const previewSection = this.contentEl.createDiv({
      cls: "heading-flow-modal-section",
    });
    previewSection.createEl("h3", {
      text:
        this.actionScope === "current-file"
          ? "Current file preview"
          : "Batch preview",
    });
    this.previewContentEl = previewSection.createDiv({
      cls: "heading-flow-preview-list",
    });
    this.renderPreview();

    const footerEl = this.contentEl.createDiv({
      cls: "heading-flow-modal-footer",
    });
    new ButtonComponent(footerEl)
      .setButtonText("Refresh Preview")
      .onClick(async () => {
        await this.reloadSourcesAndRender();
      });
    new ButtonComponent(footerEl)
      .setButtonText("Close")
      .onClick(() => this.close());
    this.applyButton = new ButtonComponent(footerEl)
      .setCta()
      .onClick(async () => {
        await this.applyBatch();
      });
    this.updateApplyButton();
  }

  private renderScopeSection(parentEl: HTMLElement): void {
    const sectionEl = parentEl.createDiv({
      cls: "heading-flow-modal-section",
    });
    sectionEl.createEl("h3", { text: "Scope" });

    new Setting(sectionEl)
      .setName("Apply to")
      .setDesc("Choose whether this run affects only the current file or the current folder.")
      .addDropdown((dropdown) => {
        dropdown
          .addOption("current-file", "Current file")
          .addOption("current-folder", "Current folder")
          .setValue(this.actionScope)
          .onChange((value) => {
            this.actionScope = value as HeadingActionScope;
            void this.reloadSourcesAndRender();
          });
      });

    if (this.actionScope !== "current-folder") {
      return;
    }

    new Setting(sectionEl)
      .setName("Include subfolders")
      .setDesc("When enabled, Markdown files in nested folders are included.")
      .addToggle((toggle) => {
        toggle.setValue(this.includeSubfolders).onChange((value) => {
          this.includeSubfolders = value;
          void this.reloadSourcesAndRender();
        });
      });
  }

  private renderSummary(): void {
    this.summaryEl.empty();
    if (!this.batchPreview) {
      return;
    }

    const items =
      this.actionScope === "current-file"
        ? [
            `Headings: ${this.batchPreview.headingCount}`,
            `Will change: ${this.batchPreview.changedHeadingCount}`,
          ]
        : [
            `Files: ${this.batchPreview.scannedFileCount}`,
            `Files will change: ${this.batchPreview.changedFileCount}`,
            `Headings: ${this.batchPreview.headingCount}`,
            `Will change: ${this.batchPreview.changedHeadingCount}`,
          ];

    for (const item of items) {
      this.summaryEl.createSpan({
        cls: "heading-flow-summary-pill",
        text: item,
      });
    }
  }

  private renderPreview(): void {
    this.previewContentEl.empty();

    if (!this.batchPreview || this.batchPreview.files.length === 0) {
      this.previewContentEl.createEl("p", {
        cls: "heading-flow-empty-state",
        text:
          this.actionScope === "current-file"
            ? this.getEmptyHeadingText()
            : "No Markdown files found in the selected scope.",
      });
      return;
    }

    if (this.actionScope === "current-folder") {
      this.renderBatchPreview();
      return;
    }

    const firstFile = this.batchPreview.files[0];
    if (!firstFile) {
      return;
    }

    const compactRows = buildCompactPreviewRows(firstFile.preview.rows);
    if (compactRows.length === 0) {
      this.previewContentEl.createEl("p", {
        cls: "heading-flow-empty-state",
        text: this.getEmptyChangeText(),
      });
      return;
    }

    for (const row of compactRows) {
      this.renderPreviewRow(this.previewContentEl, row);
    }
  }

  private renderBatchPreview(): void {
    if (!this.batchPreview) {
      return;
    }

    if (this.batchPreview.changedFileCount === 0) {
      this.previewContentEl.createEl("p", {
        cls: "heading-flow-empty-state",
        text: this.getEmptyChangeText(),
      });
      return;
    }

    let openedChangedFiles = 0;
    for (const file of this.batchPreview.files) {
      const willChange = file.preview.changedHeadingCount > 0;
      const detailsEl = this.previewContentEl.createEl("details", {
        cls: `heading-flow-batch-file${willChange ? " is-changing" : ""}`,
      });
      detailsEl.open = willChange && openedChangedFiles < 3;
      if (detailsEl.open) {
        openedChangedFiles += 1;
      }
      const summaryEl = detailsEl.createEl("summary", {
        cls: "heading-flow-batch-file-summary",
      });
      summaryEl.createSpan({
        cls: "heading-flow-batch-file-name",
        text: file.source.path,
      });
      summaryEl.createSpan({
        cls: "heading-flow-batch-file-count",
        text:
          file.preview.changedHeadingCount > 0
            ? `${file.preview.changedHeadingCount} heading${file.preview.changedHeadingCount === 1 ? "" : "s"} will change`
            : "No changes",
      });

      const compactRows = buildCompactPreviewRows(file.preview.rows);
      if (compactRows.length === 0) {
        detailsEl.createEl("p", {
          cls: "heading-flow-empty-state",
          text: this.getEmptyChangeText(),
        });
        continue;
      }

      for (const row of compactRows) {
        this.renderPreviewRow(detailsEl, row);
      }
    }
  }

  private renderPreviewRow(
    parentEl: HTMLElement,
    row: ReturnType<typeof buildCompactPreviewRows>[number],
  ): void {
    const rowEl = parentEl.createDiv({
      cls: "heading-flow-preview-row is-changing",
    });
    const lineEl = rowEl.createDiv({
      cls: "heading-flow-preview-line",
    });
    lineEl.style.paddingLeft = `${(row.level - 1) * 1.2}rem`;
    lineEl.createSpan({
      cls: "heading-flow-preview-level",
      text: `H${row.level}`,
    });
    lineEl.createSpan({
      cls: "heading-flow-preview-original",
      text: row.originalTitle,
    });
    lineEl.createSpan({
      cls: "heading-flow-preview-arrow",
      text: "→",
    });
    lineEl.createSpan({
      cls: "heading-flow-preview-final",
      text: row.finalTitle,
    });
  }

  private async applyBatch(): Promise<void> {
    if (!this.batchPreview) {
      return;
    }

    await this.options.onApplyBatch(this.batchPreview);
    this.close();
  }

  private updateApplyButton(): void {
    if (!this.applyButton) {
      return;
    }

    const changedFileCount = this.batchPreview?.changedFileCount ?? 0;
    const changedHeadingCount = this.batchPreview?.changedHeadingCount ?? 0;
    const buttonText =
      this.actionScope === "current-file"
        ? this.getApplyButtonText()
        : `Apply to ${changedFileCount} file${changedFileCount === 1 ? "" : "s"}`;

    this.applyButton
      .setButtonText(buttonText)
      .setDisabled(changedHeadingCount === 0);
  }
}

export class RemoveHeadingNumberingModal extends BaseHeadingActionModal<HeadingNumberRemovalPreview> {
  private cleanupMode: HeadingNumberRemovalMode = "numbering-style";
  private currentHeadingStylePresetId: string;
  private currentHeadingStyleConfigs: HeadingNumberingConfigs;

  constructor(
    app: App,
    options: BaseActionModalOptions<HeadingNumberRemovalPreview>,
  ) {
    super(app, options);
    this.currentHeadingStylePresetId =
      options.initialSettings.numberingPresetId;
    this.currentHeadingStyleConfigs = cloneNumberingConfigs(
      options.initialSettings.numberingConfigs,
    );
  }

  protected buildPreview(
    content: string,
    settings: HeadingToolsSettings,
  ): HeadingNumberRemovalPreview {
    return buildHeadingNumberRemovalPreview(content, settings, {
      mode: this.cleanupMode,
    });
  }

  protected buildWorkingSettings(): HeadingToolsSettings {
    return normalizeSettings({
      ...this.options.initialSettings,
      currentHeadingStylePresetId: this.currentHeadingStylePresetId,
      currentHeadingStyleConfigs: this.currentHeadingStyleConfigs,
    });
  }

  protected getApplyButtonText(): string {
    return "Apply Remove Numbering";
  }

  protected getEmptyChangeText(): string {
    return "No headings will change with the current heading style.";
  }

  protected getEmptyHeadingText(): string {
    return "No headings found in the current file.";
  }

  protected getModalTitle(): string {
    return "Remove Heading Numbering";
  }

  protected renderConfigurationSections(parentEl: HTMLElement): void {
    const modeSectionEl = parentEl.createDiv({
      cls: "heading-flow-modal-section",
    });
    modeSectionEl.createEl("h3", { text: "Removal mode" });
    modeSectionEl.createEl("p", {
      cls: "heading-flow-modal-help",
      text: "Choose one recognition method for this run. Numbering style is safer for normal files; regex rules are for unusual or dirty prefixes.",
    });
    this.renderCleanupModeCards(modeSectionEl);

    if (this.cleanupMode === "regex-rules") {
      this.renderRegexCleanupRulesSection(parentEl);
      return;
    }

    const sectionEl = parentEl.createDiv({
      cls: "heading-flow-modal-section",
    });
    this.renderNumberingConfigSection(sectionEl, {
      defaultConfigs: DEFAULT_SETTINGS.currentHeadingStyleConfigs,
      getPresetId: () => this.currentHeadingStylePresetId,
      getConfigs: () => this.currentHeadingStyleConfigs,
      presetDescription:
        "Choose how headings are currently numbered before removing numbering.",
      presetName: "Current heading style preset",
      sectionDescription:
        "These settings are used for this run only and start from your global defaults.",
      sectionTitle: "Current heading style",
      setState: (nextPresetId, nextConfigs) => {
        this.currentHeadingStylePresetId = nextPresetId;
        this.currentHeadingStyleConfigs = cloneNumberingConfigs(nextConfigs);
      },
      patternDescription: (level) =>
        level === 1
          ? "Pattern used to recognize existing H1 numbering."
          : `Pattern used to recognize existing H${level} numbering.`,
    });
  }

  private renderCleanupModeCards(parentEl: HTMLElement): void {
    const cardListEl = parentEl.createDiv({
      cls: "heading-flow-mode-card-list",
    });

    for (const mode of [
      {
        description:
          "Use the preset or custom H1-H6 numbering style below. Regex rules are ignored.",
        label: "Numbering style",
        mode: "numbering-style" as const,
      },
      {
        description:
          "Use only the advanced regex rules from settings. Numbering style patterns are ignored.",
        label: "Regex rules",
        mode: "regex-rules" as const,
      },
    ]) {
      const cardEl = cardListEl.createDiv({
        cls: `heading-flow-mode-card${
          this.cleanupMode === mode.mode ? " is-selected" : ""
        }`,
      });
      cardEl.createEl("div", {
        cls: "heading-flow-mode-card-title",
        text: mode.label,
      });
      cardEl.createEl("div", {
        cls: "heading-flow-mode-card-description",
        text: mode.description,
      });
      cardEl.addEventListener("click", () => {
        this.cleanupMode = mode.mode;
        this.rerenderModal();
      });
    }
  }

  private renderRegexCleanupRulesSection(parentEl: HTMLElement): void {
    const sectionEl = parentEl.createDiv({
      cls: "heading-flow-modal-section",
    });
    sectionEl.createEl("h3", { text: "Regex cleanup rules" });
    sectionEl.createEl("p", {
      cls: "heading-flow-modal-help",
      text: "These are your global Advanced cleanup regex rules. Only enabled matching rules will remove prefixes in this mode.",
    });

    const listEl = sectionEl.createDiv({
      cls: "heading-flow-rule-group-list",
    });
    const rules = this.buildWorkingSettings().customCleanupRules;

    if (rules.length === 0) {
      listEl.createEl("p", {
        cls: "heading-flow-empty-state",
        text: "No regex rules configured yet. Add rules in Settings > Advanced cleanup regex rules.",
      });
      return;
    }

    for (const rule of rules) {
      const rowEl = listEl.createDiv({
        cls: `heading-flow-rule-group-item${
          rule.enabled ? "" : " is-disabled"
        }`,
      });
      rowEl.createSpan({
        cls: "heading-flow-rule-group-name",
        text: rule.name,
      });
      rowEl.createSpan({
        cls: "heading-flow-rule-group-level",
        text: rule.level === "all" ? "All levels" : `H${rule.level}`,
      });
      rowEl.createSpan({
        cls: "heading-flow-rule-group-status",
        text: rule.enabled ? "Enabled" : "Disabled",
      });
      rowEl.createEl("code", {
        text: rule.pattern,
      });
    }
  }
}

export class AddRenumberHeadingNumberingModal extends BaseHeadingActionModal<HeadingRenumberPreview> {
  private numberingPresetId: string;
  private numberingConfigs: HeadingNumberingConfigs;
  private removeExistingNumberingBeforeRenumber: boolean;

  constructor(
    app: App,
    options: BaseActionModalOptions<HeadingRenumberPreview>,
  ) {
    super(app, options);
    this.numberingPresetId = options.initialSettings.numberingPresetId;
    this.numberingConfigs = cloneNumberingConfigs(
      options.initialSettings.numberingConfigs,
    );
    this.removeExistingNumberingBeforeRenumber =
      options.initialSettings.removeExistingNumberingBeforeRenumber;
  }

  protected buildPreview(
    content: string,
    settings: HeadingToolsSettings,
  ): HeadingRenumberPreview {
    return buildHeadingRenumberPreview(content, settings);
  }

  protected buildWorkingSettings(): HeadingToolsSettings {
    return normalizeSettings({
      ...this.options.initialSettings,
      currentHeadingStylePresetId: this.options.initialSettings.numberingPresetId,
      currentHeadingStyleConfigs: this.options.initialSettings.numberingConfigs,
      numberingPresetId: this.numberingPresetId,
      numberingConfigs: this.numberingConfigs,
      removeExistingNumberingBeforeRenumber:
        this.removeExistingNumberingBeforeRenumber,
    });
  }

  protected getApplyButtonText(): string {
    return "Apply Renumbering";
  }

  protected getEmptyChangeText(): string {
    return "No headings will change with the current settings.";
  }

  protected getEmptyHeadingText(): string {
    return "No headings found in the current file.";
  }

  protected getModalTitle(): string {
    return "Add/Renumber Heading Numbering";
  }

  protected renderConfigurationSections(parentEl: HTMLElement): void {
    const targetSectionEl = parentEl.createDiv({
      cls: "heading-flow-modal-section",
    });
    this.renderNumberingConfigSection(targetSectionEl, {
      defaultConfigs: DEFAULT_SETTINGS.numberingConfigs,
      getPresetId: () => this.numberingPresetId,
      getConfigs: () => this.numberingConfigs,
      presetDescription:
        "Choose how headings should be numbered after this run.",
      presetName: "Target numbering preset",
      sectionDescription:
        "These settings define the numbering style that will be applied to the current file.",
      sectionTitle: "Target numbering style",
      setState: (nextPresetId, nextConfigs) => {
        this.numberingPresetId = nextPresetId;
        this.numberingConfigs = cloneNumberingConfigs(nextConfigs);
      },
      patternDescription: (level) =>
        level === 1
          ? "Pattern used for first-level headings after renumbering."
          : `Pattern used for H${level} headings after renumbering.`,
    });

    const cleanupSectionEl = parentEl.createDiv({
      cls: "heading-flow-modal-section",
    });
    cleanupSectionEl.createEl("h3", { text: "Cleanup before renumber" });
    new Setting(cleanupSectionEl)
      .setName("Before renumbering, try to remove existing numbering")
      .setDesc(
        "Uses your global default numbering style from settings. For unusual documents, run Remove Heading Numbering first.",
      )
      .addToggle((toggle) => {
        toggle
          .setValue(this.removeExistingNumberingBeforeRenumber)
          .onChange((value) => {
            this.removeExistingNumberingBeforeRenumber = value;
            this.rerenderModal();
          });
      });
  }
}

function cloneNumberingConfigs(
  configs: HeadingNumberingConfigs,
): HeadingNumberingConfigs {
  return {
    1: { ...configs[1] },
    2: { ...configs[2] },
    3: { ...configs[3] },
    4: { ...configs[4] },
    5: { ...configs[5] },
    6: { ...configs[6] },
  };
}

function updateNumberingPreview(
  previewEl: HTMLDivElement | undefined,
  config: HeadingNumberingConfig,
  level: HeadingLevel,
): void {
  if (!previewEl) {
    return;
  }

  previewEl.setText(`Preview: ${renderNumberingConfigPreview(config, level)}`);
}
