export function countWords(text: string): number {
  return text.trim() ? text.trim().split(/\s+/).length : 0;
}

export function estimateReadingSeconds(text: string, wpm: number): number {
  const words = countWords(text);
  if (words === 0 || wpm <= 0) return 0;
  return (words / wpm) * 60;
}

export const SCROLL_SPEED_MIN = 20;
export const SCROLL_SPEED_MAX = 120;
export const SCROLL_SPEED_DEFAULT = 50;
export const SCROLL_NUDGE_PX = 80;

export function calcAutoScroll(duration: number, scrollSpeed: number): number {
  return duration * scrollSpeed;
}

export function calcScrollPosition(
  autoScroll: number,
  userNudge: number
): number {
  return Math.max(0, autoScroll + userNudge);
}
