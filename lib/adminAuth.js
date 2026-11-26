import jwt from "jsonwebtoken";

function getAdminToken(req) {
  const cookieHeader = req.headers.cookie || "";

  const cookies = Object.fromEntries(
    cookieHeader.split(";").map((cookie) => {
      const separator = cookie.indexOf("=");

      if (separator === -1) {
        return ["", ""];
      }

      const name = cookie.slice(0, separator).trim();
      const value = cookie.slice(separator + 1).trim();

      return [name, decodeURIComponent(value)];
    })
  );

  return cookies.admin_token || null;
}

export function requireAdmin(req, res) {
  const token = getAdminToken(req);

  if (!token) {
    res.status(401).json({
      success: false,
      message: "Authentication required."
    });

    return null;
  }

  if (!process.env.JWT_SECRET) {
    console.error("JWT_SECRET is not configured.");

    res.status(500).json({
      success: false,
      message: "Authentication service is not configured."
    });

    return null;
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    if (decoded.role !== "admin") {
      res.status(403).json({
        success: false,
        message: "Administrator access required."
      });

      return null;
    }

    return {
      id: decoded.id,
      name: decoded.name,
      email: decoded.email,
      role: decoded.role
    };
  } catch {
    res.status(401).json({
      success: false,
      message: "Your session is invalid or has expired."
    });

    return null;
  }
}