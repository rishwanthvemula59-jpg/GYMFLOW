const jwt = require("jsonwebtoken");
const User = require("../models/User");

/**
 * Verify the Bearer JWT token from the Authorization header,
 * confirm the user still exists and is active, attach user info
 * to the request object, and pass control with next().
 */
function authenticateToken(req, res, next) {
  const authHeader = req.headers["authorization"];

  if (!authHeader) {
    return res.status(401).json({
      success: false,
      message: "Authentication required. Missing authorization header.",
    });
  }

  const parts = authHeader.split(" ");
  if (parts.length !== 2 || parts[0] !== "Bearer") {
    return res.status(401).json({
      success: false,
      message: "Invalid authorization header format. Expected Bearer token.",
    });
  }

  const jwtToken = parts[1];

  jwt.verify(jwtToken, process.env.JWT_SECRET, async (error, payload) => {
    if (error) {
      return res.status(401).json({
        success: false,
        message: "Invalid or expired JWT token.",
      });
    }

    try {
      const user = await User.findById(payload.userId).select("-password");

      if (!user) {
        return res.status(401).json({
          success: false,
          message: "User account not found.",
        });
      }

      if (!user.isActive) {
        return res.status(403).json({
          success: false,
          message: "Your account has been deactivated. Please contact the gym administrator.",
        });
      }

      // Attach authenticated user details to request for downstream controllers
      req.userId = user._id;
      req.role = user.role;
      req.user = user;

      next();
    } catch (dbError) {
      return res.status(500).json({
        success: false,
        message: "Error verifying authenticated user.",
      });
    }
  });
}

module.exports = authenticateToken;
