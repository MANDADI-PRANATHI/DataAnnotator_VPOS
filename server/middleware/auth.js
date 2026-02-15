/**
 * Basic Auth middleware.
 * Protects all API and static routes when AUTH_USERNAME and AUTH_PASSWORD are set.
 */

import basicAuth from 'express-basic-auth';

export function createAuthMiddleware(config) {
  const { username, password } = config.auth;
  if (!username || !password) {
    return (req, res, next) => next();
  }
  return basicAuth({
    users: { [username]: password },
    challenge: true,
    realm: 'VIPOS Annotation Tool',
  });
}
