export function resolveSafeNextPath(rawNext: string | undefined, fallback: string): string {
  if (!rawNext || !rawNext.startsWith('/') || rawNext.startsWith('//')) {
    return fallback;
  }
  return rawNext;
}
