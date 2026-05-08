import { describe, expect, it } from "vitest";

import {
  buildHeadingBatchPreview,
  selectHeadingBatchFiles,
} from "../src/batch-preview";
import { buildHeadingRenumberPreview } from "../src/renumber-preview";
import { normalizeSettings } from "../src/settings-data";

describe("selectHeadingBatchFiles", () => {
  const files = [
    { name: "Intro.md", path: "Go/Intro.md" },
    { name: "GMP.md", path: "Go/Concurrency/GMP.md" },
    { name: "Draft.md", path: "Go/Draft.canvas" },
    { name: "Other.md", path: "Rust/Other.md" },
  ];

  it("selects only the active file for current-file scope", () => {
    expect(
      selectHeadingBatchFiles(files, "Go/Intro.md", "current-file", true),
    ).toEqual([{ name: "Intro.md", path: "Go/Intro.md" }]);
  });

  it("includes markdown files in subfolders by default for current-folder scope", () => {
    expect(
      selectHeadingBatchFiles(files, "Go/Intro.md", "current-folder", true),
    ).toEqual([
      { name: "Intro.md", path: "Go/Intro.md" },
      { name: "GMP.md", path: "Go/Concurrency/GMP.md" },
    ]);
  });

  it("can limit current-folder scope to direct children", () => {
    expect(
      selectHeadingBatchFiles(files, "Go/Intro.md", "current-folder", false),
    ).toEqual([{ name: "Intro.md", path: "Go/Intro.md" }]);
  });
});

describe("buildHeadingBatchPreview", () => {
  it("summarizes file and heading changes across sources", () => {
    const settings = normalizeSettings();
    const batch = buildHeadingBatchPreview(
      [
        {
          content: "# Intro\n## Scope",
          name: "Intro.md",
          path: "Go/Intro.md",
        },
        {
          content: "# 1 Already numbered",
          name: "Done.md",
          path: "Go/Done.md",
        },
      ],
      (content) => buildHeadingRenumberPreview(content, settings),
    );

    expect(batch.scannedFileCount).toBe(2);
    expect(batch.changedFileCount).toBe(1);
    expect(batch.headingCount).toBe(3);
    expect(batch.changedHeadingCount).toBe(2);
    expect(batch.files.map((file) => file.source.path)).toEqual([
      "Go/Intro.md",
      "Go/Done.md",
    ]);
  });
});
