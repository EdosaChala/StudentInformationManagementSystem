const AuditLog = require("../models/AuditLog");
const User = require("../models/User");

/* =========================================================
   ENTITY NAME
========================================================= */

function getEntityType(pathname) {
  const match = pathname.match(
    /^\/api\/([^/]+)/
  );

  if (!match) {
    return "SYSTEM";
  }

  const resource = match[1];

  const entities = {
    auth: "AUTH",
    users: "USER",
    students: "STUDENT",
    courses: "COURSE",
    enrollments: "ENROLLMENT",
    grades: "GRADE",
    transcripts: "TRANSCRIPT",
    dashboard: "DASHBOARD",
    reports: "REPORT",
    "audit-logs": "AUDIT_LOG",

    "course-sections": "COURSE_SECTION",
    "grade-governance": "GRADE_GOVERNANCE",
    "academic-terms": "ACADEMIC_TERM",
    "academic-structure": "ACADEMIC_STRUCTURE",
    "student-academic": "STUDENT_ACADEMIC",
    graduation: "GRADUATION"
  };

  return (
    entities[resource] ||
    resource
      .replace(/-/g, "_")
      .toUpperCase()
  );
}

/* =========================================================
   ENTITY ID
========================================================= */

function getEntityId(pathname) {
  const parts = pathname
    .replace(/^\/api\//, "")
    .split("/")
    .filter(Boolean);

  if (parts.length < 2) {
    return null;
  }

  /*
   * Find the first numeric path segment.
   *
   * Examples:
   * /api/users/10
   *                  ↑ 10
   *
   * /api/students/5
   *                     ↑ 5
   *
   * /api/student-academic/student/5
   *                                  ↑ 5
   *
   * /api/graduation/student/5
   *                           ↑ 5
   */

  for (let index = 1; index < parts.length; index += 1) {
    if (/^\d+$/.test(parts[index])) {
      return parts[index];
    }
  }

  return null;
}

/* =========================================================
   ACTION
========================================================= */

function getAction(method, pathname) {
  if (
    pathname === "/api/auth/login" &&
    method === "POST"
  ) {
    return "LOGIN";
  }

  switch (method) {
    case "POST":
      return "CREATE";

    case "PUT":
      return "UPDATE";

    case "PATCH":
      return "UPDATE";

    case "DELETE":
      return "DELETE";

    default:
      return "ACTION";
  }
}

/* =========================================================
   IP ADDRESS
========================================================= */

function getIpAddress(req) {
  const forwarded =
    req.headers["x-forwarded-for"];

  if (forwarded) {
    return String(forwarded)
      .split(",")[0]
      .trim();
  }

  return (
    req.socket?.remoteAddress ||
    req.ip ||
    null
  );
}

/* =========================================================
   DESCRIPTION
========================================================= */

function createDescription({
  role,
  action,
  entityType,
  entityId,
  method,
  endpoint
}) {
  const actor = role || "SYSTEM";

  const target = entityId
    ? `${entityType} #${entityId}`
    : entityType;

  return `${actor} ${action.toLowerCase()} ${target} using ${method} ${endpoint}`;
}

/* =========================================================
   AUDITABLE REQUEST
========================================================= */

function shouldAuditRequest(
  method,
  pathname
) {
  const mutationMethods = [
    "POST",
    "PUT",
    "PATCH",
    "DELETE"
  ];

  const isMutation =
    mutationMethods.includes(method);

  const isLogin =
    pathname === "/api/auth/login" &&
    method === "POST";

  const isAuditEndpoint =
    pathname.startsWith(
      "/api/audit-logs"
    );

  const isHealthEndpoint =
    pathname === "/" ||
    pathname === "/api/health";

  if (
    isAuditEndpoint ||
    isHealthEndpoint
  ) {
    return false;
  }

  return isMutation || isLogin;
}

/* =========================================================
   AUDIT MIDDLEWARE
========================================================= */

function auditMiddleware(
  req,
  res,
  next
) {
  const pathname =
    req.originalUrl.split("?")[0];

  const method =
    String(
      req.method || ""
    ).toUpperCase();

  const isLogin =
    pathname === "/api/auth/login" &&
    method === "POST";

  if (
    !shouldAuditRequest(
      method,
      pathname
    )
  ) {
    return next();
  }

  /*
   * Wait until the request has completed.
   * At this point authenticateToken, when used by the
   * route, will already have populated req.user.
   */

  res.on(
    "finish",
    async () => {
      try {
        /*
         * Only successful requests are recorded.
         *
         * 2xx = success
         * 3xx = successful redirect
         */
        if (res.statusCode >= 400) {
          return;
        }

        let userId =
          req.user?.id || null;

        let role =
          req.user?.role || null;

        /*
         * Login happens before authentication, so req.user
         * does not exist yet. Find the account using the
         * submitted email.
         */

        if (
          isLogin &&
          !userId &&
          req.body?.email
        ) {
          const email =
            String(
              req.body.email
            )
              .trim()
              .toLowerCase();

          const user =
            await User.findOne({
              where: {
                email
              },
              attributes: [
                "id",
                "role"
              ]
            });

          if (user) {
            userId =
              user.id;

            role =
              user.role;
          }
        }

        const action =
          getAction(
            method,
            pathname
          );

        const entityType =
          getEntityType(
            pathname
          );

        const entityId =
          getEntityId(
            pathname
          );

        const description =
          isLogin
            ? `${role || "USER"} successfully logged in`
            : createDescription({
                role,
                action,
                entityType,
                entityId,
                method,
                endpoint:
                  pathname
              });

        await AuditLog.create({
          userId,
          role,
          action,
          entityType,
          entityId,
          description,
          method,
          endpoint:
            pathname,
          statusCode:
            res.statusCode,
          ipAddress:
            getIpAddress(req)
        });
      } catch (error) {
        /*
         * Audit logging must never break the original
         * application request.
         */

        console.error(
          "Audit logging error:",
          error.message
        );
      }
    }
  );

  next();
}

module.exports =
  auditMiddleware;