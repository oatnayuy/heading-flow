import {
  App,
  DropdownComponent,
  Plugin,
  PluginSettingTab,
  Setting,
  TextComponent,
} from "obsidian";

import {
  DEFAULT_SETTINGS,
  FileExplorerStatsDisplay,
  HeadingLevel,
  HeadingToolsSettings,
} from "./heading-utils";
import {
  HeadingNumberingConfig,
  HeadingNumberingConfigs,
  NUMBERING_FORMAT_OPTIONS,
  NUMBERING_SOURCE_OPTIONS,
  renderNumberingConfigPreview,
} from "./numbering-model";
import { normalizeSettings } from "./settings-data";
import {
  CUSTOM_NUMBERING_PRESET_ID,
  CUSTOM_NUMBERING_PRESET_LABEL,
  NUMBERING_PRESETS,
  getPresetBackedConfigs,
} from "./numbering-presets";

const LEVELS: HeadingLevel[] = [1, 2, 3, 4, 5, 6];

export interface HeadingToolsSettingsHost {
  settings: HeadingToolsSettings;
  updateSettings(nextSettings: HeadingToolsSettings): Promise<void>;
}

interface NumberingConfigSectionOptions {
  configs: HeadingNumberingConfigs;
  defaultConfigs: HeadingNumberingConfigs;
  onPersist: (
    nextPresetId: string,
    nextConfigs: HeadingNumberingConfigs,
  ) => Promise<void>;
  presetDescription: string;
  presetId: string;
  presetName: string;
  sectionDescription: string;
  sectionTitle: string;
  patternDescription: (level: HeadingLevel) => string;
}

export class HeadingToolsSettingTab extends PluginSettingTab {
  constructor(
    app: App,
    private readonly host: Plugin & HeadingToolsSettingsHost,
  ) {
    super(app, host);
  }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();

    containerEl.createEl("h2", { text: "Heading Flow" });

    this.renderNumberingConfigSection(containerEl, {
      configs: this.host.settings.numberingConfigs,
      defaultConfigs: DEFAULT_SETTINGS.numberingConfigs,
      onPersist: async (nextPresetId, nextConfigs) => {
        await this.host.updateSettings(
          normalizeSettings({
            ...this.host.settings,
            currentHeadingStylePresetId: nextPresetId,
            currentHeadingStyleConfigs: nextConfigs,
            numberingPresetId: nextPresetId,
            numberingConfigs: nextConfigs,
          }),
        );
      },
      presetDescription:
        "Default numbering style used by Add/Renumber and Remove dialogs.",
      presetId: this.host.settings.numberingPresetId,
      presetName: "Default numbering preset",
      sectionDescription:
        "These defaults define how headings should look after numbering.",
      sectionTitle: "Default Numbering Style",
      patternDescription: (level) =>
        level === 1
          ? "Pattern used for first-level headings."
          : `Pattern used for H${level} headings.`,
    });

    new Setting(containerEl)
      .setName("File explorer heading stats")
      .setDesc("Show heading counts in the file explorer.")
      .addDropdown((dropdown) => {
        dropdown
          .addOption("off", "Off")
          .addOption("below", "Below file name")
          .addOption("right", "Right aligned")
          .setValue(this.host.settings.fileExplorerStatsDisplay)
          .onChange(async (value) => {
            await this.host.updateSettings(
              normalizeSettings({
                ...this.host.settings,
                fileExplorerStatsDisplay: value as FileExplorerStatsDisplay,
              }),
            );
          });
      });

    new Setting(containerEl)
      .setName("Cleanup before renumber")
      .setDesc(
        "Before renumbering, remove numbering that matches the default numbering style.",
      )
      .addToggle((toggle) => {
        toggle
          .setValue(this.host.settings.removeExistingNumberingBeforeRenumber)
          .onChange(async (value) => {
            await this.host.updateSettings(
              normalizeSettings({
                ...this.host.settings,
                removeExistingNumberingBeforeRenumber: value,
              }),
            );
          });
      });

    containerEl.createEl("h3", { text: "Status Bar Heading Levels" });

    for (const level of LEVELS) {
      new Setting(containerEl)
        .setName(`Show H${level}`)
        .addToggle((toggle) => {
          toggle
            .setValue(this.host.settings.visibleLevels[level])
            .onChange(async (value) => {
              await this.host.updateSettings(
                normalizeSettings({
                  ...this.host.settings,
                  visibleLevels: {
                    ...this.host.settings.visibleLevels,
                    [level]: value,
                  },
                }),
              );
            });
        });
    }
  }

  private renderNumberingConfigSection(
    containerEl: HTMLElement,
    options: NumberingConfigSectionOptions,
  ): void {
    containerEl.createEl("h3", { text: options.sectionTitle });
    containerEl.createEl("p", {
      text: options.sectionDescription,
    });

    let selectedPresetId = options.presetId;
    let draftConfigs = cloneNumberingConfigs(options.configs);
    let presetDropdown: DropdownComponent | null = null;
    const formatDropdowns: Partial<Record<HeadingLevel, DropdownComponent>> = {};
    const sourceDropdowns: Partial<Record<HeadingLevel, DropdownComponent>> = {};
    const patternInputs: Partial<Record<HeadingLevel, TextComponent>> = {};
    const previewEls: Partial<Record<HeadingLevel, HTMLDivElement>> = {};

    const syncControls = (): void => {
      for (const level of LEVELS) {
        formatDropdowns[level]?.setValue(draftConfigs[level].format);
        sourceDropdowns[level]?.setValue(draftConfigs[level].source);
        patternInputs[level]?.setValue(draftConfigs[level].pattern);
        updatePreview(previewEls[level], draftConfigs[level], level);
      }
    };

    const persistCustomConfig = async (
      level: HeadingLevel,
      patch: Partial<HeadingNumberingConfig>,
    ): Promise<void> => {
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
      updatePreview(previewEls[level], draftConfigs[level], level);
      await options.onPersist(CUSTOM_NUMBERING_PRESET_ID, draftConfigs);
    };

    new Setting(containerEl)
      .setName(options.presetName)
      .setDesc(options.presetDescription)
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
          .onChange(async (value) => {
            selectedPresetId = value;
            if (selectedPresetId === CUSTOM_NUMBERING_PRESET_ID) {
              await options.onPersist(selectedPresetId, draftConfigs);
              return;
            }

            draftConfigs = cloneNumberingConfigs(
              getPresetBackedConfigs(selectedPresetId),
            );
            syncControls();
            await options.onPersist(selectedPresetId, draftConfigs);
          });
      });

    for (const level of LEVELS) {
      const setting = new Setting(containerEl)
        .setName(`H${level} numbering`)
        .setDesc(options.patternDescription(level));
      setting.settingEl.addClass("heading-flow-numbering-setting");
      previewEls[level] = setting.descEl.createDiv({
        cls: "heading-flow-numbering-preview",
      });
      updatePreview(previewEls[level], draftConfigs[level], level);

      setting.addDropdown((dropdown) => {
        formatDropdowns[level] = dropdown;
        for (const option of NUMBERING_FORMAT_OPTIONS) {
          dropdown.addOption(option.value, option.label);
        }
        dropdown.setValue(draftConfigs[level].format).onChange(async (value) => {
          await persistCustomConfig(level, {
            format: value as HeadingNumberingConfig["format"],
          });
        });
      });

      setting.addDropdown((dropdown) => {
        sourceDropdowns[level] = dropdown;
        for (const option of NUMBERING_SOURCE_OPTIONS) {
          dropdown.addOption(option.value, option.label);
        }
        dropdown.setValue(draftConfigs[level].source).onChange(async (value) => {
          await persistCustomConfig(level, {
            source: value as HeadingNumberingConfig["source"],
          });
        });
      });

      setting.addText((text) => {
        patternInputs[level] = text;
        text
          .setPlaceholder(options.defaultConfigs[level].pattern)
          .setValue(draftConfigs[level].pattern)
          .onChange(async (value) => {
            await persistCustomConfig(level, {
              pattern: value,
            });
          });
      });
    }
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

function updatePreview(
  previewEl: HTMLDivElement | undefined,
  config: HeadingNumberingConfig,
  level: HeadingLevel,
): void {
  if (!previewEl) {
    return;
  }

  previewEl.setText(`Preview: ${renderNumberingConfigPreview(config, level)}`);
}
