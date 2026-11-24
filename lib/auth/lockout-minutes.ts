// The "?wait=" minutes a sign-in page shows after a lockout. It only feeds the
// message, so anything odd in the URL falls back to the full lock time.
export function lockoutMinutes(raw: string | undefined): number {
  const minutes = Math.round(Number(raw));
  return Number.isFinite(minutes) && minutes >= 1 && minutes <= 15 ? minutes : 15;
}
