export const HEADING_FLOW_COMMAND_SPECS = [
  {
    id: "remove-heading-numbering",
    name: "Remove heading numbering",
  },
  {
    id: "add-or-renumber-heading-numbering",
    name: "Add/Renumber heading numbering",
  },
  {
    id: "shift-heading-levels",
    name: "Shift heading levels",
  },
] as const;

export function shouldShowCurrentHeadingStyleInRenumberModal(
  _removeExistingNumberingBeforeRenumber: boolean,
): boolean {
  return false;
}
