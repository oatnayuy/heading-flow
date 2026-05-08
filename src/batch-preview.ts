export type HeadingActionScope = "current-file" | "current-folder";

export interface HeadingBatchFileCandidate {
  name: string;
  path: string;
}

export interface HeadingBatchSource {
  content: string;
  name: string;
  path: string;
}

export interface HeadingBatchPreviewLike {
  changedHeadingCount: number;
  content: string;
  headingCount: number;
}

export interface HeadingBatchPreviewFile<TPreview extends HeadingBatchPreviewLike> {
  preview: TPreview;
  source: HeadingBatchSource;
}

export interface HeadingBatchPreview<TPreview extends HeadingBatchPreviewLike> {
  changedFileCount: number;
  changedHeadingCount: number;
  files: Array<HeadingBatchPreviewFile<TPreview>>;
  headingCount: number;
  scannedFileCount: number;
}

export interface HeadingBatchApplyResult {
  appliedFileCount: number;
  changedHeadingCount: number;
  failedFileCount: number;
  skippedFileCount: number;
}

export function selectHeadingBatchFiles<TFile extends HeadingBatchFileCandidate>(
  files: TFile[],
  activeFilePath: string,
  scope: HeadingActionScope,
  includeSubfolders: boolean,
): TFile[] {
  const markdownFiles = files
    .filter((file) => isMarkdownPath(file.path))
    .sort((left, right) => left.path.localeCompare(right.path));

  if (scope === "current-file") {
    return markdownFiles.filter((file) => file.path === activeFilePath);
  }

  const activeFolderPath = getFolderPath(activeFilePath);

  return markdownFiles
    .filter((file) => {
      const folderPath = getFolderPath(file.path);
      if (folderPath === activeFolderPath) {
        return true;
      }

      return (
        includeSubfolders &&
        (activeFolderPath.length === 0 ||
          folderPath.startsWith(`${activeFolderPath}/`))
      );
    })
    .sort((left, right) => {
      if (left.path === activeFilePath) {
        return -1;
      }
      if (right.path === activeFilePath) {
        return 1;
      }
      return left.path.localeCompare(right.path);
    });
}

export function buildHeadingBatchPreview<TPreview extends HeadingBatchPreviewLike>(
  sources: HeadingBatchSource[],
  buildPreview: (content: string) => TPreview,
): HeadingBatchPreview<TPreview> {
  const files = sources.map((source) => ({
    preview: buildPreview(source.content),
    source,
  }));

  return {
    changedFileCount: files.filter((file) => file.preview.changedHeadingCount > 0)
      .length,
    changedHeadingCount: files.reduce(
      (total, file) => total + file.preview.changedHeadingCount,
      0,
    ),
    files,
    headingCount: files.reduce(
      (total, file) => total + file.preview.headingCount,
      0,
    ),
    scannedFileCount: files.length,
  };
}

function getFolderPath(filePath: string): string {
  const slashIndex = filePath.lastIndexOf("/");
  return slashIndex === -1 ? "" : filePath.slice(0, slashIndex);
}

function isMarkdownPath(filePath: string): boolean {
  return filePath.toLowerCase().endsWith(".md");
}
