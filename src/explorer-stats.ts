import {
  HeadingCountMap,
  HeadingToolsSettings,
  countHeadingsFromLevels,
  createEmptyHeadingCounts,
  formatHeadingCounts,
} from "./heading-utils";

export interface ExplorerMarkdownFile {
  path: string;
}

export function formatExplorerHeadingCounts(
  counts: HeadingCountMap,
  settings: HeadingToolsSettings,
): string {
  return formatHeadingCounts(counts, settings);
}

export function isPathInFolder(filePath: string, folderPath: string): boolean {
  return filePath.startsWith(`${folderPath}/`);
}

export function aggregateFolderHeadingCounts(
  markdownFiles: ExplorerMarkdownFile[],
  folderPath: string,
  getCountsForPath: (path: string) => HeadingCountMap | null,
): HeadingCountMap {
  const counts = createEmptyHeadingCounts();

  for (const file of markdownFiles) {
    if (!isPathInFolder(file.path, folderPath)) {
      continue;
    }

    const fileCounts = getCountsForPath(file.path);
    if (!fileCounts) {
      continue;
    }

    for (let level = 1; level <= 6; level += 1) {
      const headingLevel = level as keyof HeadingCountMap;
      counts[headingLevel] += fileCounts[headingLevel];
    }
  }

  return counts;
}

export function countCachedHeadings(
  headings: { level: number }[] | undefined,
): HeadingCountMap {
  return countHeadingsFromLevels((headings ?? []).map((heading) => heading.level));
}
