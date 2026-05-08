export interface CompactPreviewSourceRow {
  finalTitle: string;
  level: number;
  originalTitle: string;
  willChange: boolean;
}

export interface CompactPreviewRow {
  finalTitle: string;
  level: number;
  originalTitle: string;
  willChange: boolean;
}

export function buildCompactPreviewRows(
  rows: CompactPreviewSourceRow[],
): CompactPreviewRow[] {
  return rows
    .filter((row) => row.willChange)
    .map((row) => ({
      finalTitle: row.finalTitle,
      level: row.level,
      originalTitle: row.originalTitle,
      willChange: row.willChange,
    }));
}
