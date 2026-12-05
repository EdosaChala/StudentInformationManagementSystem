const STATUS_TRANSITIONS = {
  APPLIED: ["UNDER_REVIEW", "REJECTED"],
  UNDER_REVIEW: ["APPROVED", "REJECTED"],
  APPROVED: ["COMPLETED"],
  REJECTED: ["APPLIED", "UNDER_REVIEW"],
  COMPLETED: [],
};

const ROLE_PERMISSIONS = {
  ADMIN: {
    allowedStatuses: [
      "APPLIED",
      "UNDER_REVIEW",
      "APPROVED",
      "REJECTED",
      "COMPLETED",
    ],
    canOverrideTransition: true,
    canRefreshEligibility: true,
  },
  REGISTRAR: {
    allowedStatuses: [
      "UNDER_REVIEW",
      "APPROVED",
      "REJECTED",
      "COMPLETED",
    ],
    canOverrideTransition: false,
    canRefreshEligibility: true,
  },
  DEPARTMENT_HEAD: {
    allowedStatuses: [
      "UNDER_REVIEW",
      "APPROVED",
      "REJECTED",
    ],
    canOverrideTransition: false,
    canRefreshEligibility: true,
  },
};

function getRolePermissions(role) {
  return ROLE_PERMISSIONS[String(role || "").toUpperCase()] || null;
}

function canChangeStatus(role, currentStatus, nextStatus) {
  const permissions = getRolePermissions(role);
  const current = String(currentStatus || "").toUpperCase();
  const next = String(nextStatus || "").toUpperCase();

  if (!permissions || !permissions.allowedStatuses.includes(next)) {
    return false;
  }

  if (permissions.canOverrideTransition) {
    return true;
  }

  return STATUS_TRANSITIONS[current]?.includes(next) || false;
}

function canRefreshEligibility(role) {
  return getRolePermissions(role)?.canRefreshEligibility === true;
}

function getAvailableStatuses(role, currentStatus) {
  const permissions = getRolePermissions(role);

  if (!permissions) {
    return [];
  }

  if (permissions.canOverrideTransition) {
    return permissions.allowedStatuses;
  }

  const current = String(currentStatus || "").toUpperCase();
  return (STATUS_TRANSITIONS[current] || []).filter((status) =>
    permissions.allowedStatuses.includes(status)
  );
}

module.exports = {
  STATUS_TRANSITIONS,
  ROLE_PERMISSIONS,
  getRolePermissions,
  canChangeStatus,
  canRefreshEligibility,
  getAvailableStatuses,
};
