import { App, ButtonComponent, Modal, Setting } from "obsidian";

import {
  HeadingLevel,
  HeadingToolsSettings,
} from "./heading-utils";
import {
  HeadingLevelShiftDirection,
  HeadingLevelShiftOptions,
  HeadingLevelShiftPreview,
  buildHeadingLevelShiftPreview,
} from "./shift-heading-levels";
import { normalizeSettings } from "./settings-data";

const LEVELS: HeadingLevel[] = [1, 2, 3, 4, 5, 6];

interface ShiftHeadingLevelsModalOptions {
  initialSettings: HeadingToolsSettings;
  onApply: (preview: HeadingLevelShiftPreview) => Promise<void>;
  readContent: () => string;
}

export class ShiftHeadingLevelsModal extends Modal {
  private applyButton!: ButtonComponent;
  private content = "";
  private direction: HeadingLevelShiftDirection = "promote";
  private endLevel: HeadingLevel = 6;
  private preview: HeadingLevelShiftPreview | null = null;
  private previewContentEl!: HTMLDivElement;
  private renumberAfterShift = true;
  private startLevel: HeadingLevel = 2;
  private summaryEl!: HTMLDivElement;

  constructor(
    app: App,
    private readonly options: ShiftHeadingLevelsModalOptions,
  ) {
    super(app);
  }

  override onOpen(): void {
    this.setTitle("Shift Heading Levels");
    this.modalEl.addClass("heading-flow-modal");
    this.content = this.options.readContent();
    this.render();
  }

  override onClose(): void {
    this.contentEl.empty();
  }

  private render(): void {
    this.recomputePreview();
    this.contentEl.empty();

    this.summaryEl = this.contentEl.createDiv({
      cls: "heading-flow-modal-summary",
    });
    this.renderSummary();
    this.renderConfigurationSection(this.contentEl);

    const previewSectionEl = this.contentEl.createDiv({
      cls: "heading-flow-modal-section",
    });
    previewSectionEl.createEl("h3", {
      text: "Current file preview",
    });
    this.previewContentEl = previewSectionEl.createDiv({
      cls: "heading-flow-preview-list",
    });
    this.renderPreview();

    const footerEl = this.contentEl.createDiv({
      cls: "heading-flow-modal-footer",
    });
    new ButtonComponent(footerEl)
      .setButtonText("Refresh Preview")
      .onClick(() => {
        this.content = this.options.readContent();
        this.render();
      });
    new ButtonComponent(footerEl)
      .setButtonText("Close")
      .onClick(() => this.close());
    this.applyButton = new ButtonComponent(footerEl)
      .setCta()
      .setButtonText("Apply Shift")
      .onClick(async () => {
        if (!this.preview) {
          return;
        }

        await this.options.onApply(this.preview);
        this.close();
      });
    this.updateApplyButton();
  }

  private renderConfigurationSection(parentEl: HTMLElement): void {
    const sectionEl = parentEl.createDiv({
      cls: "heading-flow-modal-section",
    });
    sectionEl.createEl("h3", { text: "Shift settings" });

    new Setting(sectionEl)
      .setName("Direction")
      .setDesc("Promote moves H3 to H2. Demote moves H2 to H3.")
      .addDropdown((dropdown) => {
        dropdown
          .addOption("promote", "Promote")
          .addOption("demote", "Demote")
          .setValue(this.direction)
          .onChange((value) => {
            this.direction = value as HeadingLevelShiftDirection;
            this.render();
          });
      });

    new Setting(sectionEl)
      .setName("Heading range")
      .setDesc("Only headings within this range are shifted.")
      .addDropdown((dropdown) => {
        for (const level of LEVELS) {
          dropdown.addOption(String(level), `H${level}`);
        }
        dropdown.setValue(String(this.startLevel)).onChange((value) => {
          this.startLevel = Number(value) as HeadingLevel;
          if (this.startLevel > this.endLevel) {
            this.endLevel = this.startLevel;
          }
          this.render();
        });
      })
      .addDropdown((dropdown) => {
        for (const level of LEVELS) {
          dropdown.addOption(String(level), `H${level}`);
        }
        dropdown.setValue(String(this.endLevel)).onChange((value) => {
          this.endLevel = Number(value) as HeadingLevel;
          if (this.endLevel < this.startLevel) {
            this.startLevel = this.endLevel;
          }
          this.render();
        });
      });

    new Setting(sectionEl)
      .setName("Renumber after shifting")
      .setDesc(
        "Uses your global default numbering style. Cleanup before renumber follows the global setting.",
      )
      .addToggle((toggle) => {
        toggle.setValue(this.renumberAfterShift).onChange((value) => {
          this.renumberAfterShift = value;
          this.render();
        });
      });
  }

  private recomputePreview(): void {
    this.preview = buildHeadingLevelShiftPreview(
      this.content,
      this.buildWorkingSettings(),
      this.buildShiftOptions(),
    );
  }

  private buildShiftOptions(): HeadingLevelShiftOptions {
    return {
      direction: this.direction,
      endLevel: this.endLevel,
      renumberAfterShift: this.renumberAfterShift,
      startLevel: this.startLevel,
    };
  }

  private buildWorkingSettings(): HeadingToolsSettings {
    return normalizeSettings({
      ...this.options.initialSettings,
      currentHeadingStylePresetId: this.options.initialSettings.numberingPresetId,
      currentHeadingStyleConfigs: this.options.initialSettings.numberingConfigs,
      numberingPresetId: this.options.initialSettings.numberingPresetId,
      numberingConfigs: this.options.initialSettings.numberingConfigs,
    });
  }

  private renderSummary(): void {
    this.summaryEl.empty();
    if (!this.preview) {
      return;
    }

    for (const item of [
      `Headings: ${this.preview.headingCount}`,
      `Shifted: ${this.preview.shiftedHeadingCount}`,
      `Will change: ${this.preview.changedHeadingCount}`,
    ]) {
      this.summaryEl.createSpan({
        cls: "heading-flow-summary-pill",
        text: item,
      });
    }
  }

  private renderPreview(): void {
    this.previewContentEl.empty();
    if (!this.preview || this.preview.headingCount === 0) {
      this.previewContentEl.createEl("p", {
        cls: "heading-flow-empty-state",
        text: "No headings found in the current file.",
      });
      return;
    }

    const changedRows = this.preview.rows.filter((row) => row.willChange);
    if (changedRows.length === 0) {
      this.previewContentEl.createEl("p", {
        cls: "heading-flow-empty-state",
        text: "No headings will change with the current settings.",
      });
      return;
    }

    for (const row of changedRows) {
      this.renderPreviewRow(row);
    }
  }

  private renderPreviewRow(row: HeadingLevelShiftPreview["rows"][number]): void {
    const rowEl = this.previewContentEl.createDiv({
      cls: "heading-flow-preview-row is-changing",
    });
    const lineEl = rowEl.createDiv({
      cls: "heading-flow-preview-line heading-flow-shift-preview-line",
    });
    lineEl.style.paddingLeft = `${(row.finalLevel - 1) * 1.2}rem`;
    lineEl.createSpan({
      cls: "heading-flow-preview-level",
      text:
        row.originalLevel === row.finalLevel
          ? `H${row.finalLevel}`
          : `H${row.originalLevel} → H${row.finalLevel}`,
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

  private updateApplyButton(): void {
    this.applyButton.setDisabled((this.preview?.changedHeadingCount ?? 0) === 0);
  }
}
