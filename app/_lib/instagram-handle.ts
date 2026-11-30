export function normalizeInstagramHandle(value: string): string | null {
  const handle = value.trim().replace(/^@/, "").toLocaleLowerCase("en-US");

  if (!/^[a-z0-9._]{1,30}$/.test(handle)) {
    return null;
  }

  return `@${handle}`;
}
