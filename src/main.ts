import {
  MarkdownFileInfo,
  MarkdownView,
  Notice,
  Plugin,
  TFile,
  TFolder,
  setIcon,
} from "obsidian";

import {
  AddRenumberHeadingNumberingModal,
  RemoveHeadingNumberingModal,
} from "./action-modals";
import {
  HeadingActionScope,
  HeadingBatchApplyResult,
  HeadingBatchPreview,
  HeadingBatchPreviewLike,
  HeadingBatchSource,
  selectHeadingBatchFiles,
} from "./batch-preview";
import { HEADING_FLOW_COMMAND_SPECS } from "./command-flows";
import {
  HeadingToolsSettings,
  HeadingCountMap,
  FileExplorerStatsDisplay,
  countHeadingsFromLevels,
  countHeadingsInContent,
  formatHeadingCounts,
} from "./heading-utils";
import {
  aggregateFolderHeadingCounts,
  countCachedHeadings,
  formatExplorerHeadingCounts,
  isPathInFolder,
} from "./explorer-stats";
import { CleanupRulesModal } from "./preview-modal";
import { normalizeSettings } from "./settings-data";
import { HeadingToolsSettingTab } from "./settings";
import { ShiftHeadingLevelsModal } from "./shift-heading-levels-modal";
import { needsStatusBarChildren } from "./status-bar-content";

export default class HeadingToolsPlugin extends Plugin {
  settings!: HeadingToolsSettings;
  private explorerStatsObserver: MutationObserver | null = null;
  private explorerStatsRefreshTimer: number | null = null;
  private statusBarItemEl!: HTMLElement;
  private statusBarIconEl: HTMLSpanElement | null = null;
  private statusBarTextEl: HTMLSpanElement | null = null;

  override async onload(): Promise<void> {
    const savedData =
      ((await this.loadData()) as Partial<HeadingToolsSettings> | null) ??
      undefined;
    this.settings = normalizeSettings(savedData);

    this.statusBarItemEl = this.addStatusBarItem();
    this.statusBarItemEl.addClass("heading-tools-statusbar");
    this.ensureStatusBarChildren();

    this.addCommand({
      id: HEADING_FLOW_COMMAND_SPECS[0].id,
      name: HEADING_FLOW_COMMAND_SPECS[0].name,
      checkCallback: (checking) => {
        const view = this.app.workspace.getActiveViewOfType(MarkdownView);
        if (!view?.file) {
          return false;
        }

        if (!checking) {
          this.openRemoveHeadingNumberingModal();
        }

        return true;
      },
    });
    this.addCommand({
      id: HEADING_FLOW_COMMAND_SPECS[1].id,
      name: HEADING_FLOW_COMMAND_SPECS[1].name,
      checkCallback: (checking) => {
        const view = this.app.workspace.getActiveViewOfType(MarkdownView);
        if (!view?.file) {
          return false;
        }

        if (!checking) {
          this.openAddRenumberHeadingNumberingModal();
        }

        return true;
      },
    });
    this.addCommand({
      id: HEADING_FLOW_COMMAND_SPECS[2].id,
      name: HEADING_FLOW_COMMAND_SPECS[2].name,
      checkCallback: (checking) => {
        const view = this.app.workspace.getActiveViewOfType(MarkdownView);
        if (!view?.file) {
          return false;
        }

        if (!checking) {
          this.openShiftHeadingLevelsModal();
        }

        return true;
      },
    });

    this.addSettingTab(new HeadingToolsSettingTab(this.app, this));

    this.app.workspace.onLayoutReady(() => {
      this.startExplorerStatsObserver();
      this.scheduleExplorerStatsRefresh();
    });
    this.registerEvent(
      this.app.workspace.on("layout-change", () => {
        this.startExplorerStatsObserver();
        this.scheduleExplorerStatsRefresh();
      }),
    );
    this.registerEvent(
      this.app.workspace.on("file-open", () => {
        void this.refreshStatusBar();
      }),
    );
    this.registerEvent(
      this.app.workspace.on("active-leaf-change", () => {
        void this.refreshStatusBar();
      }),
    );
    this.registerEvent(
      this.app.workspace.on("editor-change", (editor, info) => {
        const infoFile = getInfoFile(info);
        const activeFile = this.app.workspace.getActiveFile();
        if (!infoFile || infoFile.path !== activeFile?.path) {
          return;
        }

        this.renderStatusBar(countHeadingsInContent(editor.getValue()));
      }),
    );
    this.registerEvent(
      this.app.metadataCache.on("changed", (file) => {
        const activeFile = this.app.workspace.getActiveFile();
        if (file.path === activeFile?.path) {
          void this.refreshStatusBar();
        }
        this.scheduleExplorerStatsRefresh();
      }),
    );
    this.registerEvent(
      this.app.metadataCache.on("resolved", () => {
        void this.refreshStatusBar();
        this.scheduleExplorerStatsRefresh();
      }),
    );
    this.registerEvent(
      this.app.vault.on("rename", () => {
        this.scheduleExplorerStatsRefresh();
      }),
    );
    this.registerEvent(
      this.app.vault.on("delete", () => {
        this.scheduleExplorerStatsRefresh();
      }),
    );
    this.registerEvent(
      this.app.vault.on("create", () => {
        this.scheduleExplorerStatsRefresh();
      }),
    );
    this.register(() => {
      if (this.explorerStatsRefreshTimer !== null) {
        window.clearTimeout(this.explorerStatsRefreshTimer);
        this.explorerStatsRefreshTimer = null;
      }
      this.explorerStatsObserver?.disconnect();
      this.explorerStatsObserver = null;
    });

    await this.refreshStatusBar();
  }

  async updateSettings(nextSettings: HeadingToolsSettings): Promise<void> {
    this.settings = normalizeSettings(nextSettings);
    await this.saveData(this.settings);
    await this.refreshStatusBar();
    this.scheduleExplorerStatsRefresh();
  }

  openCleanupRulesModal(): void {
    new CleanupRulesModal(this.app, {
      initialSettings: this.settings,
      onSaveSettings: async (nextSettings) => {
        await this.updateSettings(nextSettings);
      },
    }).open();
  }

  openRemoveHeadingNumberingModal(): void {
    const view = this.app.workspace.getActiveViewOfType(MarkdownView);
    if (!view?.file) {
      new Notice("Open a Markdown file to remove heading numbering.");
      return;
    }

    new RemoveHeadingNumberingModal(this.app, {
      initialSettings: this.settings,
      onApplyBatch: async (preview) => {
        const result = await this.applyBatchPreview(view, preview);
        this.showRemoveNumberingNotice(result);
        await this.refreshStatusBar();
      },
      readBatchSources: async (scope, includeSubfolders) =>
        this.readBatchSources(view, scope, includeSubfolders),
    }).open();
  }

  openAddRenumberHeadingNumberingModal(): void {
    const view = this.app.workspace.getActiveViewOfType(MarkdownView);
    if (!view?.file) {
      new Notice("Open a Markdown file to add or renumber heading numbering.");
      return;
    }

    new AddRenumberHeadingNumberingModal(this.app, {
      initialSettings: this.settings,
      onApplyBatch: async (preview) => {
        const result = await this.applyBatchPreview(view, preview);
        this.showRenumberNotice(result);
        await this.refreshStatusBar();
      },
      readBatchSources: async (scope, includeSubfolders) =>
        this.readBatchSources(view, scope, includeSubfolders),
    }).open();
  }

  openShiftHeadingLevelsModal(): void {
    const view = this.app.workspace.getActiveViewOfType(MarkdownView);
    if (!view?.file || !view.editor) {
      new Notice("Open a Markdown file to shift heading levels.");
      return;
    }

    new ShiftHeadingLevelsModal(this.app, {
      initialSettings: this.settings,
      onApply: async (preview) => {
        view.editor.setValue(preview.content);
        new Notice(
          `Updated ${preview.changedHeadingCount} heading${preview.changedHeadingCount === 1 ? "" : "s"}.`,
        );
        await this.refreshStatusBar();
        this.scheduleExplorerStatsRefresh();
      },
      readContent: () => view.editor.getValue(),
    }).open();
  }

  private async refreshStatusBar(): Promise<void> {
    this.ensureStatusBarChildren();
    const view = this.app.workspace.getActiveViewOfType(MarkdownView);
    const file = view?.file;

    if (!file) {
      this.statusBarTextEl?.setText("");
      this.statusBarItemEl.hide();
      return;
    }

    this.statusBarItemEl.show();

    if (view.editor) {
      this.renderStatusBar(countHeadingsInContent(view.editor.getValue()));
      return;
    }

    const cache = this.app.metadataCache.getFileCache(file);
    const levels = cache?.headings?.map((heading) => heading.level) ?? [];
    this.renderStatusBar(countHeadingsFromLevels(levels));
  }

  private renderStatusBar(
    counts: ReturnType<typeof countHeadingsInContent>,
  ): void {
    this.ensureStatusBarChildren();
    const text = formatHeadingCounts(counts, this.settings);
    this.statusBarTextEl?.setText(text);
    if (text.length === 0) {
      this.statusBarItemEl.hide();
      return;
    }

    this.statusBarItemEl.show();
  }

  private startExplorerStatsObserver(): void {
    this.explorerStatsObserver?.disconnect();
    this.explorerStatsObserver = null;

    const fileExplorerContainers = this.getFileExplorerContainers();
    if (fileExplorerContainers.length === 0) {
      return;
    }

    this.explorerStatsObserver = new MutationObserver(() => {
      this.scheduleExplorerStatsRefresh();
    });

    for (const container of fileExplorerContainers) {
      this.explorerStatsObserver.observe(container, {
        attributeFilter: ["class", "data-novel-word-count-plugin", "data-path"],
        attributes: true,
        childList: true,
        subtree: true,
      });
    }
  }

  private scheduleExplorerStatsRefresh(): void {
    if (this.explorerStatsRefreshTimer !== null) {
      return;
    }

    this.explorerStatsRefreshTimer = window.setTimeout(() => {
      this.explorerStatsRefreshTimer = null;
      this.refreshExplorerStats();
    }, 50);
  }

  private refreshExplorerStats(): void {
    const fileExplorerContainers = this.getFileExplorerContainers();
    if (fileExplorerContainers.length === 0) {
      return;
    }

    if (this.settings.fileExplorerStatsDisplay === "off") {
      for (const container of fileExplorerContainers) {
        const titleEls = container.querySelectorAll<HTMLElement>(
          ".nav-file-title, .nav-folder-title",
        );
        for (const titleEl of titleEls) {
          this.removeExplorerStats(titleEl);
        }
      }
      return;
    }

    const markdownFiles = this.app.vault.getMarkdownFiles().map((file) => ({
      path: file.path,
    }));

    for (const container of fileExplorerContainers) {
      const titleEls = container.querySelectorAll<HTMLElement>(
        ".nav-file-title[data-path], .nav-folder-title[data-path]",
      );
      for (const titleEl of titleEls) {
        const path = titleEl.getAttribute("data-path");
        if (!path) {
          this.removeExplorerStats(titleEl);
          continue;
        }

        const counts = this.getExplorerHeadingCounts(path, markdownFiles);
        const text = counts
          ? formatExplorerHeadingCounts(counts, this.settings)
          : "";
        this.renderExplorerStats(
          titleEl,
          text,
          this.settings.fileExplorerStatsDisplay,
        );
      }
    }
  }

  private getFileExplorerContainers(): HTMLElement[] {
    return this.app.workspace
      .getLeavesOfType("file-explorer")
      .map((leaf) => leaf.view.containerEl)
      .filter((container): container is HTMLElement => Boolean(container));
  }

  private getExplorerHeadingCounts(
    path: string,
    markdownFiles: { path: string }[],
  ): HeadingCountMap | null {
    const abstractFile = this.app.vault.getAbstractFileByPath(path);

    if (abstractFile instanceof TFile) {
      if (abstractFile.extension !== "md") {
        return null;
      }

      return countCachedHeadings(
        this.app.metadataCache.getFileCache(abstractFile)?.headings,
      );
    }

    if (abstractFile instanceof TFolder) {
      if (!markdownFiles.some((file) => isPathInFolder(file.path, path))) {
        return null;
      }

      return aggregateFolderHeadingCounts(markdownFiles, path, (filePath) => {
        const file = this.app.vault.getAbstractFileByPath(filePath);
        if (!(file instanceof TFile)) {
          return null;
        }

        return countCachedHeadings(
          this.app.metadataCache.getFileCache(file)?.headings,
        );
      });
    }

    return null;
  }

  private renderExplorerStats(
    titleEl: HTMLElement,
    text: string,
    display: Exclude<FileExplorerStatsDisplay, "off">,
  ): void {
    let statsEl = titleEl.querySelector<HTMLSpanElement>(
      ":scope > .heading-flow-explorer-counts",
    );

    if (text.length === 0) {
      this.removeExplorerStats(titleEl);
      return;
    }

    const titleContentEl = titleEl.querySelector<HTMLElement>(
      ":scope > .nav-file-title-content, :scope > .nav-folder-title-content, :scope > .tree-item-inner",
    );
    if (!titleContentEl) {
      return;
    }

    if (!statsEl) {
      statsEl = titleEl.createSpan({
        cls: "heading-flow-explorer-counts",
      });
    }

    if (statsEl.getText() !== text) {
      statsEl.setText(text);
    }
    titleEl.addClass("heading-flow-explorer-has-counts");
    titleEl.toggleClass(
      "heading-flow-explorer-stats-below",
      display === "below",
    );
    titleEl.toggleClass(
      "heading-flow-explorer-stats-right",
      display === "right",
    );

    if (statsEl.previousElementSibling !== titleContentEl) {
      titleEl.insertBefore(statsEl, titleContentEl.nextSibling);
    }

    statsEl.toggleClass(
      "has-following-meta",
      hasFollowingExplorerMetadata(statsEl),
    );
  }

  private removeExplorerStats(titleEl: HTMLElement): void {
    titleEl
      .querySelector<HTMLSpanElement>(":scope > .heading-flow-explorer-counts")
      ?.remove();
    titleEl.removeClass("heading-flow-explorer-has-counts");
    titleEl.removeClass("heading-flow-explorer-stats-below");
    titleEl.removeClass("heading-flow-explorer-stats-right");
  }

  private ensureStatusBarChildren(): void {
    if (
      !needsStatusBarChildren(
        this.statusBarItemEl,
        this.statusBarIconEl,
        this.statusBarTextEl,
      )
    ) {
      return;
    }

    this.statusBarItemEl.replaceChildren();
    this.statusBarIconEl = this.statusBarItemEl.createSpan({
      cls: "heading-tools-statusbar-icon",
    });
    setIcon(this.statusBarIconEl, "hash");
    this.statusBarTextEl = this.statusBarItemEl.createSpan({
      cls: "heading-tools-statusbar-text",
    });
  }

  private async readBatchSources(
    view: MarkdownView,
    scope: HeadingActionScope,
    includeSubfolders: boolean,
  ): Promise<HeadingBatchSource[]> {
    const activeFile = view.file;
    if (!activeFile) {
      return [];
    }

    const files =
      scope === "current-file"
        ? [activeFile]
        : selectHeadingBatchFiles(
            this.app.vault.getMarkdownFiles(),
            activeFile.path,
            scope,
            includeSubfolders,
          );

    const sources: HeadingBatchSource[] = [];
    for (const file of files) {
      sources.push({
        content: await this.readFileContent(view, file),
        name: file.name,
        path: file.path,
      });
    }

    return sources;
  }

  private async applyBatchPreview<TPreview extends HeadingBatchPreviewLike>(
    view: MarkdownView,
    batchPreview: HeadingBatchPreview<TPreview>,
  ): Promise<HeadingBatchApplyResult> {
    const result: HeadingBatchApplyResult = {
      appliedFileCount: 0,
      changedHeadingCount: 0,
      failedFileCount: 0,
      skippedFileCount: 0,
    };

    for (const filePreview of batchPreview.files) {
      if (filePreview.preview.changedHeadingCount === 0) {
        continue;
      }

      const file = this.app.vault.getAbstractFileByPath(filePreview.source.path);
      if (!(file instanceof TFile)) {
        result.failedFileCount += 1;
        continue;
      }

      const latestContent = await this.readFileContent(view, file);
      if (latestContent !== filePreview.source.content) {
        result.skippedFileCount += 1;
        continue;
      }

      await this.writeFileContent(view, file, filePreview.preview.content);
      result.appliedFileCount += 1;
      result.changedHeadingCount += filePreview.preview.changedHeadingCount;
    }

    return result;
  }

  private async readFileContent(
    view: MarkdownView,
    file: TFile,
  ): Promise<string> {
    return view.file?.path === file.path && view.editor
      ? view.editor.getValue()
      : this.app.vault.cachedRead(file);
  }

  private async writeFileContent(
    view: MarkdownView,
    file: TFile,
    content: string,
  ): Promise<void> {
    if (view.file?.path === file.path && view.editor) {
      view.editor.setValue(content);
      return;
    }

    await this.app.vault.modify(file, content);
  }

  private showRemoveNumberingNotice(
    result: Pick<
      HeadingBatchApplyResult,
      "appliedFileCount" | "changedHeadingCount" | "failedFileCount" | "skippedFileCount"
    >,
  ): void {
    new Notice(formatBatchResultNotice("Removed numbering", result));
  }

  private showRenumberNotice(
    result: Pick<
      HeadingBatchApplyResult,
      "appliedFileCount" | "changedHeadingCount" | "failedFileCount" | "skippedFileCount"
    >,
  ): void {
    new Notice(formatBatchResultNotice("Renumbered", result));
  }
}

function getInfoFile(info: MarkdownView | MarkdownFileInfo): TFile | null {
  const maybeFile = info.file;
  return maybeFile instanceof TFile ? maybeFile : null;
}

function formatBatchResultNotice(
  verb: string,
  result: Pick<
    HeadingBatchApplyResult,
    "appliedFileCount" | "changedHeadingCount" | "failedFileCount" | "skippedFileCount"
  >,
): string {
  if (result.appliedFileCount === 0 && result.changedHeadingCount === 0) {
    const skipSuffix =
      result.skippedFileCount > 0
        ? ` Skipped ${result.skippedFileCount} file${result.skippedFileCount === 1 ? "" : "s"} changed after preview.`
        : "";
    const failSuffix =
      result.failedFileCount > 0
        ? ` Failed ${result.failedFileCount} file${result.failedFileCount === 1 ? "" : "s"}.`
        : "";
    return `No heading changes applied.${skipSuffix}${failSuffix}`;
  }

  const skipSuffix =
    result.skippedFileCount > 0
      ? ` Skipped ${result.skippedFileCount} file${result.skippedFileCount === 1 ? "" : "s"} changed after preview.`
      : "";
  const failSuffix =
    result.failedFileCount > 0
      ? ` Failed ${result.failedFileCount} file${result.failedFileCount === 1 ? "" : "s"}.`
      : "";

  return `${verb} ${result.changedHeadingCount} heading${result.changedHeadingCount === 1 ? "" : "s"} in ${result.appliedFileCount} file${result.appliedFileCount === 1 ? "" : "s"}.${skipSuffix}${failSuffix}`;
}

function hasFollowingExplorerMetadata(statsEl: HTMLElement): boolean {
  let sibling = statsEl.nextElementSibling;
  while (sibling) {
    if (!sibling.classList.contains("heading-flow-explorer-counts")) {
      return true;
    }
    sibling = sibling.nextElementSibling;
  }

  return false;
}
