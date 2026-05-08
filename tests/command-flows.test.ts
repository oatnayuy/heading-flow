import { describe, expect, it } from "vitest";

import {
  HEADING_FLOW_COMMAND_SPECS,
  shouldShowCurrentHeadingStyleInRenumberModal,
} from "../src/command-flows";

describe("HEADING_FLOW_COMMAND_SPECS", () => {
  it("registers the user-facing heading flow commands", () => {
    expect(
      HEADING_FLOW_COMMAND_SPECS.map((command) => command.name),
    ).toEqual([
      "Remove heading numbering",
      "Add/Renumber heading numbering",
      "Shift heading levels",
    ]);
  });
});

describe("shouldShowCurrentHeadingStyleInRenumberModal", () => {
  it("does not show current heading style fields in the renumber modal", () => {
    expect(shouldShowCurrentHeadingStyleInRenumberModal(true)).toBe(false);
    expect(shouldShowCurrentHeadingStyleInRenumberModal(false)).toBe(false);
  });
});
