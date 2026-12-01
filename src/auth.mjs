import { timingSafeEqual } from 'node:crypto';

export function isAuthorized(authorizationHeader, expectedToken) {
  if (typeof expectedToken !== 'string' || expectedToken.length < 32) return false;
  if (typeof authorizationHeader !== 'string') return false;

  const match = /^Bearer ([A-Za-z0-9_-]{40,})$/.exec(authorizationHeader);
  if (!match) return false;
  const supplied = Buffer.from(match[1]);
  const expected = Buffer.from(expectedToken);
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}
