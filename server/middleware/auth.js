
export function createAuthMiddleware(config) {
  const { username, password } = config.auth;

  if (!username || !password) {
    return (req, res, next) => next();
  }

  return (req, res, next) => {
    const authHeader = req.headers.authorization;

    if (!authHeader) {
      return res.status(401).json({ error: "Authentication required" });
    }

    const [scheme, credentials] = authHeader.split(" ");
    if (!/^Basic$/i.test(scheme) || !credentials) {
      return res.status(401).json({ error: "Invalid authentication scheme" });
    }

    const [user, pass] = Buffer.from(credentials, "base64")
      .toString()
      .split(":");

    // Compare trimmed values to match login route logic
    if (
      user && pass &&
      String(user).trim() === String(username).trim() &&
      String(pass).trim() === String(password).trim()
    ) {
      return next();
    }

    return res.status(401).json({ error: "Invalid credentials" });
  };
}
