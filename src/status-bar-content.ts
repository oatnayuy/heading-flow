type StatusBarChildLike = {
  parentElement: object | null;
};

export function needsStatusBarChildren(
  container: object,
  iconEl: StatusBarChildLike | null,
  textEl: StatusBarChildLike | null,
): boolean {
  return (
    !iconEl ||
    !textEl ||
    iconEl.parentElement !== container ||
    textEl.parentElement !== container
  );
}
