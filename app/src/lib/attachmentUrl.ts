// A stored URL is data, not executable navigation. PDF previews remain sandboxed.
export function attachmentUrl(value?: string): string | undefined {
  if (!value) return undefined;
  try {
    const parsed = new URL(value);
    return ['blob:', 'https:', 'http:'].includes(parsed.protocol) ? value : undefined;
  } catch { return undefined; }
}
