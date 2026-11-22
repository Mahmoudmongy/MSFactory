export function normalizeUsername(value: unknown): string {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

export function isValidUsername(value: string): boolean {
  return /^[a-z0-9._-]{3,40}$/.test(value);
}

export function syntheticLoginEmail(username: string): string {
  return `${username}@accounts.msfactory.example`;
}
