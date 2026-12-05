/*
|---------------------------------------------------------------------------
| ROLE AUTHORIZATION MIDDLEWARE
|---------------------------------------------------------------------------
|
| Handles authorization after JWT authentication.
|
| Authentication:
|   authenticateToken()
|
| Authorization:
|   authorizeRoles(...)
|
| Supported roles:
|   ADMIN
|   REGISTRAR
|   DEPARTMENT_HEAD
|   LECTURE
|   STUDENT
|   COLLEGE
|
|--------------------------------------------------------------------------- 
*/

const ALLOWED_ROLES = [
  "ADMIN",
  "REGISTRAR",
  "DEPARTMENT_HEAD",
  "LECTURE",
  "STUDENT",
  "COLLEAGUE_DEAN"
];

/*
|---------------------------------------------------------------------------
| AUTHORIZE ROLES
|--------------------------------------------------------------------------- 
|
| Example:
|
| authorizeRoles("ADMIN")
|
| authorizeRoles(
|   "ADMIN",
|   "REGISTRAR"
| )
|
|--------------------------------------------------------------------------- 
*/

function authorizeRoles(...allowedRoles) {
  return (req, res, next) => {
    /*
    |-----------------------------------------------------------------------
    | Authentication must happen first
    |-----------------------------------------------------------------------
    */

    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Authentication required."
      });
    }

    /*
    |-----------------------------------------------------------------------
    | Normalize authenticated user role
    |-----------------------------------------------------------------------
    */

    const userRole =
      String(req.user.role || "")
        .trim()
        .toUpperCase();

    if (!userRole) {
      return res.status(403).json({
        success: false,
        message:
          "User role is not available."
      });
    }

    /*
    |-----------------------------------------------------------------------
    | Validate authenticated role
    |-----------------------------------------------------------------------
    */

    if (
      !ALLOWED_ROLES.includes(userRole)
    ) {
      return res.status(403).json({
        success: false,
        message:
          "User has an invalid system role."
      });
    }

    /*
    |-----------------------------------------------------------------------
    | Normalize requested roles
    |-----------------------------------------------------------------------
    */

    const normalizedRoles =
      allowedRoles
        .map((role) =>
          String(role || "")
            .trim()
            .toUpperCase()
        )
        .filter(Boolean);

    /*
    |-----------------------------------------------------------------------
    | Configuration protection
    |-----------------------------------------------------------------------
    */

    if (
      normalizedRoles.length === 0
    ) {
      return res.status(500).json({
        success: false,
        message:
          "Authorization roles are not configured."
      });
    }

    /*
    |-----------------------------------------------------------------------
    | Authorization check
    |-----------------------------------------------------------------------
    */

    if (
      !normalizedRoles.includes(
        userRole
      )
    ) {
      return res.status(403).json({
        success: false,
        message:
          "You are not authorized to access this resource."
      });
    }

    /*
    |-----------------------------------------------------------------------
    | Authorized
    |-----------------------------------------------------------------------
    */

    req.user.role = userRole;

    return next();
  };
}

module.exports = {
  authorizeRoles
};
