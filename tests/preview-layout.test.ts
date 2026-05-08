import { describe, expect, it } from "vitest";

import { buildCompactPreviewRows } from "../src/preview-layout";
import { buildHeadingRenumberPreview } from "../src/renumber-preview";
import { normalizeSettings } from "../src/settings-data";

describe("buildCompactPreviewRows", () => {
  it("keeps only headings that will change while preserving their levels", () => {
    const settings = normalizeSettings({});
    const content = [
      "# 1 Intro",
      "## Section 1.1 Scope",
      "### 1.1.1 Details",
    ].join("\n");

    const preview = buildHeadingRenumberPreview(content, settings);

    expect(buildCompactPreviewRows(preview.rows)).toEqual([
      {
        finalTitle: "1.1 Section 1.1 Scope",
        level: 2,
        originalTitle: "Section 1.1 Scope",
        willChange: true,
      },
    ]);
  });

  it("returns no rows when the current file is already up to date", () => {
    const settings = normalizeSettings({});
    const content = [
      "# 1 Intro",
      "## 1.1 Scope",
      "### 1.1.1 Details",
    ].join("\n");

    const preview = buildHeadingRenumberPreview(content, settings);

    expect(buildCompactPreviewRows(preview.rows)).toEqual([]);
  });
});
