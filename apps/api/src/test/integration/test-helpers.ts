/**
 * Shared helpers for integration tests.
 */
export function getCookieValue(setCookie: string | string[] | undefined, name: string): string {
  const cookies = Array.isArray(setCookie) ? setCookie : setCookie ? [setCookie] : [];
  const prefix = `${name}=`;
  const match = cookies.find((cookie) => cookie.startsWith(prefix));
  if (!match) {
    throw new Error(`Cookie "${name}" not found in response`);
  }
  return decodeURIComponent(match.slice(prefix.length).split(';')[0]);
}

export function cookieHeaderFromSetCookie(setCookie: string | string[] | undefined): string {
  const cookies = Array.isArray(setCookie) ? setCookie : setCookie ? [setCookie] : [];
  return cookies.map((cookie) => cookie.split(';')[0]).join('; ');
}
