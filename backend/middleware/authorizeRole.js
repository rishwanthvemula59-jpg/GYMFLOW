/**
 * Role-based authorization middleware.
 * Restricts route access to users matching the requiredRole ("admin" or "member").
 */
function authorizeRole(requiredRole) {
  return function (req, res, next) {
    if (!req.user || !req.role) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    if (req.role !== requiredRole) {
      return res.status(403).json({
        success: false,
        message: "Access forbidden. You do not have permission to perform this action.",
      });
    }

    next();
  };
}

module.exports = authorizeRole;
