import { describe, expect, it } from "vitest";

import {
  buildNumberingPrefixPattern,
  createDefaultNumberingConfigs,
  renderNumberingPattern,
  sanitizeNumberingConfigs,
} from "../src/numbering-model";

const counters = {
  1: 1,
  2: 2,
  3: 3,
  4: 4,
  5: 5,
  6: 6,
};

describe("renderNumberingPattern", () => {
  it("renders full-path decimal numbering by default", () => {
    const configs = createDefaultNumberingConfigs();

    expect(renderNumberingPattern(configs[3], counters, 3)).toBe("1.2.3 ");
  });

  it("renders current-level Chinese numbering when configured", () => {
    expect(
      renderNumberingPattern(
        {
          format: "chinese",
          pattern: "（{{number}}）",
          source: "current",
        },
        counters,
        2,
      ),
    ).toBe("（二）");
  });

  it("supports explicit path, current, and level tokens", () => {
    expect(
      renderNumberingPattern(
        {
          format: "upper-alpha",
          pattern: "{{path}} / {{current}} / {{n1}}-{{n3}} ",
          source: "current",
        },
        counters,
        3,
      ),
    ).toBe("A.B.C / C / A-C ");
  });

  it("renders roman and alphabetic formats", () => {
    expect(
      renderNumberingPattern(
        {
          format: "lower-roman",
          pattern: "{{number}} ",
          source: "path",
        },
        counters,
        4,
      ),
    ).toBe("i.ii.iii.iv ");
  });
});

describe("buildNumberingPrefixPattern", () => {
  it("requires whitespace when the pattern ends directly with a number token", () => {
    const regex = new RegExp(
      buildNumberingPrefixPattern({
        format: "decimal",
        pattern: "{{number}} ",
        source: "path",
      }),
    );

    expect("1.2 Scope".match(regex)?.[0]).toBe("1.2 ");
    expect("1.2Scope".match(regex)).toBeNull();
  });

  it("allows optional whitespace after an explicit separator", () => {
    const regex = new RegExp(
      buildNumberingPrefixPattern({
        format: "decimal",
        pattern: "{{number}}. ",
        source: "current",
      }),
    );

    expect("1.Scope".match(regex)?.[0]).toBe("1.");
    expect("1. Scope".match(regex)?.[0]).toBe("1. ");
  });

  it("builds cleanup regexes for non-decimal formats", () => {
    const regex = new RegExp(
      buildNumberingPrefixPattern({
        format: "chinese",
        pattern: "（{{number}}）",
        source: "current",
      }),
    );

    expect("（二）范围".match(regex)?.[0]).toBe("（二）");
  });
});

describe("sanitizeNumberingConfigs", () => {
  it("falls back when format, source, or pattern is invalid", () => {
    const defaults = createDefaultNumberingConfigs();

    expect(
      sanitizeNumberingConfigs({
        1: {
          format: "decimal",
          pattern: "第{{number}}章 ",
          source: "current",
        },
        2: {
          format: "unknown" as never,
          pattern: "Section",
          source: "other" as never,
        },
      }),
    ).toEqual({
      ...defaults,
      1: {
        format: "decimal",
        pattern: "第{{number}}章 ",
        source: "current",
      },
    });
  });
});
