const MIN_DRAG_PX = 40;

// By direction and not by where it was left, so a short and quick drag is enough.
export function isOpenAfterDrag(wasOpen: boolean, movedUpPx: number): boolean {
  if (movedUpPx >= MIN_DRAG_PX) return true;
  if (movedUpPx <= -MIN_DRAG_PX) return false;
  return wasOpen;
}
