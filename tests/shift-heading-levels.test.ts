import { describe, expect, it } from "vitest";

import {
  buildHeadingLevelShiftPreview,
  shiftHeadingLevels,
} from "../src/shift-heading-levels";
import { normalizeSettings } from "../src/settings-data";

describe("buildHeadingLevelShiftPreview", () => {
  it("promotes the selected heading range and renumbers the final document", () => {
    const content = [
      "## 1 Part one",
      "### 1.1 Go basics",
      "#### 1.1.1 GMP model",
      "### 1.2 Channels",
    ].join("\n");

    const preview = buildHeadingLevelShiftPreview(content, normalizeSettings(), {
      direction: "promote",
      endLevel: 4,
      renumberAfterShift: true,
      startLevel: 3,
    });

    expect(preview.content).toBe(
      [
        "## 1 Part one",
        "## 2 Go basics",
        "### 2.1 GMP model",
        "## 3 Channels",
      ].join("\n"),
    );
    expect(preview.changedHeadingCount).toBe(3);
    expect(
      preview.rows.map((row) => ({
        finalLevel: row.finalLevel,
        finalTitle: row.finalTitle,
        originalLevel: row.originalLevel,
        originalTitle: row.originalTitle,
        willChange: row.willChange,
      })),
    ).toEqual([
      {
        finalLevel: 2,
        finalTitle: "1 Part one",
        originalLevel: 2,
        originalTitle: "1 Part one",
        willChange: false,
      },
      {
        finalLevel: 2,
        finalTitle: "2 Go basics",
        originalLevel: 3,
        originalTitle: "1.1 Go basics",
        willChange: true,
      },
      {
        finalLevel: 3,
        finalTitle: "2.1 GMP model",
        originalLevel: 4,
        originalTitle: "1.1.1 GMP model",
        willChange: true,
      },
      {
        finalLevel: 2,
        finalTitle: "3 Channels",
        originalLevel: 3,
        originalTitle: "1.2 Channels",
        willChange: true,
      },
    ]);
  });

  it("can shift heading markers without changing numbering text", () => {
    const preview = buildHeadingLevelShiftPreview(
      "## 1 Intro\n### 1.1 Scope",
      normalizeSettings(),
      {
        direction: "demote",
        endLevel: 3,
        renumberAfterShift: false,
        startLevel: 2,
      },
    );

    expect(preview.content).toBe("### 1 Intro\n#### 1.1 Scope");
    expect(preview.changedHeadingCount).toBe(2);
    expect(preview.rows.map((row) => row.finalTitle)).toEqual([
      "1 Intro",
      "1.1 Scope",
    ]);
  });
});

describe("shiftHeadingLevels", () => {
  it("returns the same final content as the preview", () => {
    const content = "### Intro\n#### Scope";
    const settings = normalizeSettings({
      removeExistingNumberingBeforeRenumber: false,
    });
    const options = {
      direction: "promote" as const,
      endLevel: 4 as const,
      renumberAfterShift: true,
      startLevel: 3 as const,
    };

    expect(shiftHeadingLevels(content, settings, options).content).toBe(
      buildHeadingLevelShiftPreview(content, settings, options).content,
    );
  });
});
