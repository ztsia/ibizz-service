/**
 * Lightweight auth helper that attaches the current user id from a simple token.
 *
 * Expected header format (from /api/users/login):
 *   Authorization: Bearer token-<userId>
 *
 * If the header is missing or invalid, req.currentUserId will be undefined.
 */
export function attachCurrentUser(req, _res, next) {
  const auth = req.headers['authorization'] || req.headers['Authorization'] || '';
  const match = /^Bearer\s+token-(.+)$/.exec(String(auth));
  if (match && match[1]) {
    req.currentUserId = match[1];
  }
  next();
}


