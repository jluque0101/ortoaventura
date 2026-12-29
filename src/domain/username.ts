export const USERNAME_MIN_LENGTH = 3;
export const USERNAME_MAX_LENGTH = 20;
export const PASSWORD_MIN_LENGTH = 6;

export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase();
}

/** Lower-case letters, digits, dot, hyphen and underscore; starts with a letter or digit. */
export function isValidUsername(raw: string): boolean {
  const username = normalizeUsername(raw);
  return (
    username.length >= USERNAME_MIN_LENGTH &&
    username.length <= USERNAME_MAX_LENGTH &&
    /^[a-z0-9][a-z0-9._-]*$/.test(username)
  );
}
