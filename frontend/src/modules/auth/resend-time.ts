export function currentTime(): number {
  return Date.now();
}
export function deadlineAfter(seconds: number): number {
  return currentTime() + seconds * 1000;
}
