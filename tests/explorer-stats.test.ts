import { describe, expect, it } from "vitest";

import { DEFAULT_SETTINGS } from "../src/heading-utils";
import {
  aggregateFolderHeadingCounts,
  formatExplorerHeadingCounts,
  isPathInFolder,
} from "../src/explorer-stats";

describe("formatExplorerHeadingCounts", () => {
  it("uses the same visible H-level text as the status bar", () => {
    const text = formatExplorerHeadingCounts(
      { 1: 0, 2: 8, 3: 42, 4: 0, 5: 0, 6: 0 },
      {
        ...DEFAULT_SETTINGS,
        visibleLevels: {
          1: true,
          2: true,
          3: true,
          4: false,
          5: false,
          6: false,
        },
      },
    );

    expect(text).toBe("H1:0 H2:8 H3:42");
  });
});

describe("isPathInFolder", () => {
  it("matches nested markdown files without matching similarly named folders", () => {
    expect(isPathInFolder("Go/01.Basic.md", "Go")).toBe(true);
    expect(isPathInFolder("Go/Nested/01.Basic.md", "Go")).toBe(true);
    expect(isPathInFolder("Golang/01.Basic.md", "Go")).toBe(false);
  });
});

describe("aggregateFolderHeadingCounts", () => {
  it("sums counts for markdown files inside a folder and its subfolders", () => {
    const counts = aggregateFolderHeadingCounts(
      [
        { path: "Go/01.Basic.md" },
        { path: "Go/Nested/02.Channel.md" },
        { path: "Go Notes.md" },
        { path: "Python/01.Basic.md" },
      ],
      "Go",
      (path) =>
        ({
          "Go/01.Basic.md": { 1: 1, 2: 2, 3: 0, 4: 0, 5: 0, 6: 0 },
          "Go/Nested/02.Channel.md": {
            1: 0,
            2: 1,
            3: 7,
            4: 0,
            5: 0,
            6: 0,
          },
          "Go Notes.md": { 1: 9, 2: 9, 3: 9, 4: 0, 5: 0, 6: 0 },
          "Python/01.Basic.md": { 1: 4, 2: 4, 3: 4, 4: 0, 5: 0, 6: 0 },
        })[path] ?? null,
    );

    expect(counts).toEqual({ 1: 1, 2: 3, 3: 7, 4: 0, 5: 0, 6: 0 });
  });
});
