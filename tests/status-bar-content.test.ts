import { describe, expect, it } from "vitest";

import { needsStatusBarChildren } from "../src/status-bar-content";

describe("needsStatusBarChildren", () => {
  it("returns false when both icon and text are still attached", () => {
    const container = {};
    const icon = { parentElement: container };
    const text = { parentElement: container };

    expect(needsStatusBarChildren(container, icon, text)).toBe(false);
  });

  it("returns true when the text node was detached from the container", () => {
    const container = {};
    const icon = { parentElement: container };
    const text = { parentElement: null };

    expect(needsStatusBarChildren(container, icon, text)).toBe(true);
  });

  it("returns true when either child is missing", () => {
    const container = {};

    expect(needsStatusBarChildren(container, null, null)).toBe(true);
  });
});
