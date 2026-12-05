// MainLayout.jsx

import {
  NavLink,
  Outlet,
  useLocation,
  useNavigate,
} from "react-router-dom";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { logout } from "../services/api";
import ProfileAvatar from "../components/ProfileAvatar";
import MessageInboxPopover from "../components/MessageInboxPopover";


/* =========================================================
   SIMS ROLES
========================================================= */

const ROLES = {
  ADMIN: "ADMIN",
  REGISTRAR: "REGISTRAR",
  DEPARTMENT_HEAD: "DEPARTMENT_HEAD",
  LECTURE: "LECTURE",
  STUDENT: "STUDENT",
  COLLEAGUE_DEAN: "COLLEAGUE_DEAN",
};


/* =========================================================
   ROLE LABELS
========================================================= */

const ROLE_LABELS = {
  ADMIN: "Administrator",
  REGISTRAR: "Registrar",
  DEPARTMENT_HEAD: "Department Head",
  LECTURE: "Lecturer",
  STUDENT: "Student",
  COLLEAGUE_DEAN: "COLLEAGUE DEAN",
};


/* =========================================================
   CURRENT USER
========================================================= */

function getCurrentUser() {
  try {
    const raw = localStorage.getItem("sims_user");

    if (!raw) {
      return null;
    }

    const user = JSON.parse(raw);

    if (!user || typeof user !== "object") {
      return null;
    }

    const normalizedRole = String(user.role || "").trim().toUpperCase();
    if (normalizedRole === "FACULTY") {
      user.role = "LECTURE";
      localStorage.setItem("sims_user", JSON.stringify(user));
    } else if (normalizedRole === "COLLEAGUE") {
      user.role = "COLLEAGUE_DEAN";
      localStorage.setItem("sims_user", JSON.stringify(user));
    }

    return user;
  } catch (error) {
    console.error(
      "Failed to read sims_user:",
      error
    );

    return null;
  }
}


/* =========================================================
   NORMALIZE ROLE
========================================================= */

function normalizeRole(role) {
  const normalized = String(role || "").trim().toUpperCase();
  if (normalized === "FACULTY") return "LECTURE";
  return normalized === "COLLEAGUE" ? "COLLEAGUE_DEAN" : normalized;
}


/* =========================================================
   FULL NAME
========================================================= */

function getFullName(user) {
  const firstName = String(
    user?.firstName || ""
  ).trim();

  const lastName = String(
    user?.lastName || ""
  ).trim();

  const combinedName =
    `${firstName} ${lastName}`.trim();

  return (
    combinedName ||
    user?.fullName ||
    user?.name ||
    user?.username ||
    user?.email ||
    "User"
  );
}


/* =========================================================
   MENU ITEMS
   YOUR ORIGINAL ROLE PERMISSIONS ARE PRESERVED
========================================================= */

const MENU_ITEMS = [
  {
    path: "/profile",
    label: "My Profile",
    icon: "👤",
    group: "Account",
    roles: Object.values(ROLES),
  },

  {
    path: "/change-password",
    label: "Change Password",
    icon: "🔐",
    group: "Account",
    roles: Object.values(ROLES),
  },

  {
    path: "/dashboard",
    label: "Dashboard Overview",
    icon: "▦",
    group: "Overview",
    roles: Object.values(ROLES),
  },

  {
    path: "/students",
    label: "Students",
    icon: "👨‍🎓",
    group: "Student Management",
    roles: [
      ROLES.ADMIN,
      ROLES.REGISTRAR,
      ROLES.DEPARTMENT_HEAD,
      ROLES.LECTURE,
      ROLES.COLLEAGUE_DEAN,
    ],
  },

  {
    path: "/student-information-storage",
    label: "Student Information Storage",
    icon: "▣",
    group: "Student Management",
    roles: [
      ROLES.ADMIN,
      ROLES.REGISTRAR,
    ],
  },

  {
    path: "/freshman-registration",
    label: "Uploaded Students CSV File",
    icon: "🎓",
    group: "Student Management",
    roles: [
      ROLES.ADMIN,
      ROLES.REGISTRAR,
    ],
  },

  {
    path: "/freshman-applications",
    label: "Freshman Registered Students",
    icon: "📋",
    group: "Student Management",
    roles: [
      ROLES.ADMIN,
      ROLES.REGISTRAR,
    ],
  },

  {
    path: "/freshman-eligibility",
    label: "Student CSV File Upload",
    icon: "✅",
    group: "Student Management",
    roles: [
      ROLES.ADMIN,
      ROLES.REGISTRAR,
    ],
  },

  {
    path: "/academic-structure",
    label: "Academic Structure",
    icon: "🏛",
    group: "Academic",
    roles: [
      ROLES.ADMIN,
      ROLES.REGISTRAR,
      ROLES.DEPARTMENT_HEAD,
      ROLES.LECTURE,
      ROLES.STUDENT,
    ],
  },

  {
    path: "/student-academic",
    label: "Student Academic",
    icon: "🎓",
    group: "Academic",
    roles: [
      ROLES.ADMIN,
      ROLES.REGISTRAR,
      ROLES.DEPARTMENT_HEAD,
      ROLES.STUDENT,
    ],
  },

  {
    path: "/courses",
    label: "Courses",
    icon: "📚",
    group: "Academic",
    roles: [
      ROLES.ADMIN,
      ROLES.REGISTRAR,
      ROLES.DEPARTMENT_HEAD,
      ROLES.LECTURE,
      ROLES.STUDENT,
    ],
  },

  {
    path: "/department-head/faculty",
    label: "Lecturer Management",
    icon: "👨‍🏫",
    group: "Academic",
    roles: [
      ROLES.ADMIN,
      ROLES.REGISTRAR,
      ROLES.DEPARTMENT_HEAD,
    ],
  },

  {
    path: "/faculty-department-assignments",
    label: "Lecturer Department Assignment",
    icon: "🏢",
    group: "Academic",
    roles: [
      ROLES.ADMIN,
      ROLES.REGISTRAR,
    ],
  },


  {
    path: "/faculty/grades",
    label: "Lecturer Grade Entry",
    icon: "✍️",
    group: "Academic",
    roles: [ROLES.LECTURE],
  },


  {
    path: "/registration",
    label: "Registration",
    icon: "📝",
    group: "Registration",
    roles: [ROLES.STUDENT],
  },

  {
    path: "/department-course-slip",
    label: "Course Slip Management",
    icon: "🗂",
    group: "Registration",
    roles: [
      ROLES.ADMIN,
      ROLES.REGISTRAR,
      ROLES.DEPARTMENT_HEAD,
    ],
  },

  {
    path: "/course-slips",
    label: "My Course Slip",
    icon: "📑",
    group: "Registration",
    roles: [
      ROLES.STUDENT,
    ],
  },

  {
    path: "/grades",
    label: "Grades",
    icon: "✓",
    group: "Academic",
    roles: [
      ROLES.ADMIN,
      ROLES.REGISTRAR,
      ROLES.DEPARTMENT_HEAD,
      ROLES.LECTURE,
      ROLES.STUDENT,
    ],
  },

  {
    path: "/gpa-records",
    label: "GPA Record",
    icon: "📈",
    group: "Academic",
    roles: [
      ROLES.ADMIN,
      ROLES.REGISTRAR,
    ],
  },

  {
    path: "/grade-governance",
    label: "Grade Governance",
    icon: "🔐",
    group: "Academic",
    roles: [
      ROLES.ADMIN,
      ROLES.REGISTRAR,
      ROLES.LECTURE,
    ],
  },

  {
    path: "/department/grade-review",
    label: "Department Grade Review",
    icon: "▤",
    group: "Academic",
    roles: [
      ROLES.ADMIN,
      ROLES.REGISTRAR,
      ROLES.DEPARTMENT_HEAD,
    ],
  },

  {
    path: "/transcripts",
    label: "Transcripts",
    icon: "📄",
    group: "Academic",
    roles: [
      ROLES.ADMIN,
      ROLES.REGISTRAR,
      ROLES.STUDENT,
    ],
  },

  {
    path: "/academic-terms",
    label: "Academic Terms",
    icon: "📅",
    group: "Academic",
    roles: [
      ROLES.ADMIN,
      ROLES.REGISTRAR,
      ROLES.DEPARTMENT_HEAD,
    ],
  },

  {
    path: "/penalty-registrations",
    label: "Penalty Registered Students",
    icon: "⚠️",
    group: "Academic",
    roles: [
      ROLES.ADMIN,
      ROLES.REGISTRAR,
    ],
  },

  {
    path: "/graduation",
    label: "Graduation",
    icon: "🏆",
    group: "Academic",
    roles: [
      ROLES.ADMIN,
      ROLES.REGISTRAR,
      ROLES.DEPARTMENT_HEAD,
      ROLES.STUDENT,
    ],
  },

  {
    path: "/reports",
    label: "Reports",
    icon: "📊",
    group: "Reports",
    roles: [
      ROLES.ADMIN,
      ROLES.REGISTRAR,
      ROLES.DEPARTMENT_HEAD,
      ROLES.LECTURE,
    ],
  },

  {
    path: "/users",
    label: "Users",
    icon: "👥",
    group: "Administration",
    roles: [
      ROLES.ADMIN,
      ROLES.REGISTRAR,
    ],
  },

  {
    path: "/audit-logs",
    label: "Audit Logs",
    icon: "📋",
    group: "Administration",
    roles: [
      ROLES.ADMIN,
    ],
  },
  {
    path: "/colleges",
    label: "Colleges",
    icon: "🏛",
    group: "Administration",
    roles: [ROLES.ADMIN, ROLES.REGISTRAR],
  },
  {
    path: "/departments",
    label: "Departments",
    icon: "🏢",
    group: "Administration",
    roles: [
      ROLES.ADMIN,
      ROLES.REGISTRAR,
    ],
  },
  {
    path: "/college/departments",
    label: "Departments",
    icon: "🏢",
    group: "College",
    roles: [ROLES.COLLEAGUE_DEAN],
  },
  {
    path: "/college/department-head-management",
    label: "DepartmentHead Management",
    icon: "🏛",
    group: "College",
    roles: [ROLES.COLLEAGUE_DEAN],
  },
];


/* =========================================================
   GROUP ORDER
========================================================= */

const GROUP_ORDER = [
  "Account",
  "Overview",
  "Student Management",
  "Academic",
  "Registration",
  "Reports",
  "College",
  "Administration",
];


/* =========================================================
   ICON
========================================================= */

function Icon({
  name,
  size = 18,
}) {
  const icons = {
    menu: (
      <>
        <line x1="4" y1="6" x2="20" y2="6" />
        <line x1="4" y1="12" x2="20" y2="12" />
        <line x1="4" y1="18" x2="20" y2="18" />
      </>
    ),

    search: (
      <>
        <circle
          cx="11"
          cy="11"
          r="6.5"
        />
        <line
          x1="16"
          y1="16"
          x2="21"
          y2="21"
        />
      </>
    ),

    bell: (
      <>
        <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
        <path d="M10 21h4" />
      </>
    ),

    sun: (
      <>
        <circle
          cx="12"
          cy="12"
          r="4"
        />
        <line
          x1="12"
          y1="2"
          x2="12"
          y2="4"
        />
        <line
          x1="12"
          y1="20"
          x2="12"
          y2="22"
        />
        <line
          x1="4.93"
          y1="4.93"
          x2="6.34"
          y2="6.34"
        />
        <line
          x1="17.66"
          y1="17.66"
          x2="19.07"
          y2="19.07"
        />
        <line
          x1="2"
          y1="12"
          x2="4"
          y2="12"
        />
        <line
          x1="20"
          y1="12"
          x2="22"
          y2="12"
        />
        <line
          x1="4.93"
          y1="19.07"
          x2="6.34"
          y2="17.66"
        />
        <line
          x1="17.66"
          y1="6.34"
          x2="19.07"
          y2="4.93"
        />
      </>
    ),

    moon: (
      <path d="M21 12.8A8.5 8.5 0 1 1 11.2 3a6.7 6.7 0 0 0 9.8 9.8Z" />
    ),

    user: (
      <>
        <circle
          cx="12"
          cy="8"
          r="3.5"
        />
        <path
          d="M5 21a7 7 0 0 1 14 0"
        />
      </>
    ),

    settings: (
      <>
        <circle
          cx="12"
          cy="12"
          r="3"
        />
        <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-1.8 1.8-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5v.1h-2.6v-.1a1.7 1.7 0 0 0-1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1-1.8-1.8.1-.1A1.7 1.7 0 0 0 8 15a1.7 1.7 0 0 0-1.5-1H6.4v-2.6h.1a1.7 1.7 0 0 0 1.5-1 1.7 1.7 0 0 0-.3-1.9l-.1-.1 1.8-1.8.1.1a1.7 1.7 0 0 0 1.9.3 1.7 1.7 0 0 0 1-1.5v-.1h2.6v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1 1.8 1.8-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.5 1h.1V14h-.1a1.7 1.7 0 0 0-1.5 1Z" />
      </>
    ),

    logout: (
      <>
        <path d="M10 17l5-5-5-5" />
        <path d="M15 12H3" />
        <path d="M21 3v18" />
      </>
    ),

    chevronDown: (
      <polyline points="6 9 12 15 18 9" />
    ),

    chevronLeft: (
      <polyline points="15 18 9 12 15 6" />
    ),

    chevronRight: (
      <polyline points="9 18 15 12 9 6" />
    ),

    star: (
      <path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9L12 3Z" />
    ),

    close: (
      <>
        <line
          x1="6"
          y1="6"
          x2="18"
          y2="18"
        />
        <line
          x1="18"
          y1="6"
          x2="6"
          y2="18"
        />
      </>
    ),
  };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {icons[name]}
    </svg>
  );
}


/* =========================================================
   COMMAND PALETTE
========================================================= */

function CommandPalette({
  open,
  onClose,
  items,
  onNavigate,
}) {
  const [query, setQuery] =
    useState("");

  useEffect(() => {
    if (!open) {
      setQuery("");
      return;
    }

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        onClose();
      }
    }

    window.addEventListener(
      "keydown",
      handleKeyDown
    );

    return () => {
      window.removeEventListener(
        "keydown",
        handleKeyDown
      );
    };
  }, [
    open,
    onClose,
  ]);

  if (!open) {
    return null;
  }

  const filteredItems =
    items.filter(item => {
      const text =
        `${item.label} ${item.path}`.toLowerCase();

      return text.includes(
        query.toLowerCase()
      );
    });

  return (
    <div
      className="sims-command-overlay"
      onMouseDown={event => {
        if (
          event.target ===
          event.currentTarget
        ) {
          onClose();
        }
      }}
    >
      <div className="sims-command">

        <div className="sims-command-search">

          <Icon
            name="search"
            size={19}
          />

          <input
            autoFocus
            value={query}
            onChange={event =>
              setQuery(
                event.target.value
              )
            }
            placeholder="Search SIMS..."
          />

          <kbd>
            ESC
          </kbd>

        </div>

        <div className="sims-command-results">

          {filteredItems.length === 0 ? (
            <div className="sims-command-empty">
              No matching pages.
            </div>
          ) : (
            filteredItems.map(item => (
              <button
                key={item.path}
                type="button"
                className="sims-command-item"
                onClick={() => {
                  onNavigate(
                    item.path
                  );

                  onClose();
                }}
              >

                <span className="sims-command-icon">
                  {item.icon}
                </span>

                <span className="sims-command-text">

                  <strong>
                    {item.label}
                  </strong>

                  <small>
                    {item.path}
                  </small>

                </span>

              </button>
            ))
          )}

        </div>

      </div>
    </div>
  );
}


/* =========================================================
   MAIN LAYOUT
========================================================= */

function MainLayout() {
  const navigate =
    useNavigate();

  const location =
    useLocation();

  const [sidebarOpen, setSidebarOpen] =
    useState(false);

  const [sidebarCollapsed, setSidebarCollapsed] =
    useState(() => {
      return (
        localStorage.getItem(
          "sims_sidebar_collapsed"
        ) === "true"
      );
    });

  const [commandOpen, setCommandOpen] =
    useState(false);

  const [userMenuOpen, setUserMenuOpen] =
    useState(false);

  const [theme, setTheme] =
    useState(() => {
      return (
        localStorage.getItem(
          "sims_theme"
        ) || "light"
      );
    });

  const [favorites, setFavorites] =
    useState(() => {
      try {
        return JSON.parse(
          localStorage.getItem(
            "sims_favorites"
          ) || "[]"
        );
      } catch {
        return [];
      }
    });

  const [recentItems, setRecentItems] =
    useState(() => {
      try {
        return JSON.parse(
          localStorage.getItem(
            "sims_recent"
          ) || "[]"
        );
      } catch {
        return [];
      }
    });

  const [user, setUser] =
    useState(
      getCurrentUser
    );

  const userIdentityRef = useRef(
    user?.id ?? user?.email ?? user?.username ?? null
  );


  /* =======================================================
     USER
  ======================================================= */

  const role =
    normalizeRole(
      user?.role
    );

  const fullName =
    getFullName(user);

  const roleLabel =
    ROLE_LABELS[role] ||
    "User";

  const initials =
    fullName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map(part =>
        part
          .charAt(0)
          .toUpperCase()
      )
      .join("") || "U";


  /* =======================================================
     VISIBLE MENU
  ======================================================= */

  const visibleMenuItems =
    useMemo(() => {
      return MENU_ITEMS.filter(
        item =>
          item.roles.includes(
            role
          )
      );
    }, [role]);


  /* =======================================================
     GROUPED MENU
  ======================================================= */

  const groupedMenu =
    useMemo(() => {
      return GROUP_ORDER.map(
        group => ({
          group,
          items:
            visibleMenuItems.filter(
              item =>
                item.group ===
                group
            ),
        })
      ).filter(
        group =>
          group.items.length > 0
      );
    }, [
      visibleMenuItems,
    ]);


  /* =======================================================
     THEME
  ======================================================= */

  useEffect(() => {
    localStorage.setItem(
      "sims_theme",
      theme
    );

    document.documentElement.dataset.theme =
      theme;
  }, [theme]);


  /* =======================================================
     SIDEBAR STATE
  ======================================================= */

  useEffect(() => {
    localStorage.setItem(
      "sims_sidebar_collapsed",
      String(
        sidebarCollapsed
      )
    );
  }, [
    sidebarCollapsed,
  ]);


  /* =======================================================
     USER REFRESH
  ======================================================= */

  useEffect(() => {
    function refreshUser() {
      const nextUser = getCurrentUser();
      const nextIdentity =
        nextUser?.id ?? nextUser?.email ?? nextUser?.username ?? null;

      if (nextIdentity !== userIdentityRef.current) {
        userIdentityRef.current = nextIdentity;
        if (nextIdentity) {
          setSidebarCollapsed(false);
          localStorage.setItem("sims_sidebar_collapsed", "false");
        }
      }

      setUser(nextUser);
    }

    window.addEventListener(
      "storage",
      refreshUser
    );

    window.addEventListener(
      "sims-auth-changed",
      refreshUser
    );

    return () => {
      window.removeEventListener(
        "storage",
        refreshUser
      );

      window.removeEventListener(
        "sims-auth-changed",
        refreshUser
      );
    };
  }, []);


  /* =======================================================
     CLOSE SIDEBAR ON ROUTE CHANGE
  ======================================================= */

  useEffect(() => {
    setUserMenuOpen(false);
  }, [
    location.pathname,
  ]);


  /* =======================================================
     KEYBOARD SHORTCUT
  ======================================================= */

  useEffect(() => {
    function handleKeyDown(event) {
      if (
        (event.ctrlKey ||
          event.metaKey) &&
        event.key.toLowerCase() ===
          "k"
      ) {
        event.preventDefault();

        setCommandOpen(true);
      }

      if (
        event.key === "Escape"
      ) {
        setCommandOpen(false);
        setSidebarOpen(false);
        setUserMenuOpen(false);
      }
    }

    window.addEventListener(
      "keydown",
      handleKeyDown
    );

    return () => {
      window.removeEventListener(
        "keydown",
        handleKeyDown
      );
    };
  }, []);


  /* =======================================================
     ACTIVE ROUTE
  ======================================================= */

  function isItemActive(path) {
    if (
      path === "/dashboard"
    ) {
      return (
        location.pathname ===
        "/dashboard"
      );
    }

    return (
      location.pathname ===
        path ||
      location.pathname.startsWith(
        `${path}/`
      )
    );
  }


  /* =======================================================
     NAVIGATE
  ======================================================= */

  function navigateTo(path) {
    navigate(path);

    setSidebarOpen(false);
    setUserMenuOpen(false);

    setRecentItems(current => {
      const updated = [
        path,
        ...current.filter(
          item =>
            item !== path
        ),
      ];

      const limited =
        updated.slice(0, 6);

      localStorage.setItem(
        "sims_recent",
        JSON.stringify(
          limited
        )
      );

      return limited;
    });
  }


  /* =======================================================
     FAVORITE
  ======================================================= */

  function toggleFavorite(path) {
    setFavorites(current => {
      const updated =
        current.includes(path)
          ? current.filter(
              item =>
                item !== path
            )
          : [
              ...current,
              path,
            ];

      localStorage.setItem(
        "sims_favorites",
        JSON.stringify(
          updated
        )
      );

      return updated;
    });
  }


  /* =======================================================
     LOGOUT
  ======================================================= */

  async function handleLogout() {
    try {
      await logout();
    } catch (error) {
      console.error(
        "Logout error:",
        error
      );
    }

    localStorage.removeItem(
      "sims_user"
    );

    window.dispatchEvent(
      new Event(
        "sims-auth-changed"
      )
    );

    navigate(
      "/login",
      {
        replace: true,
      }
    );
  }


  /* =======================================================
     THEME TOGGLE
  ======================================================= */

  function toggleTheme() {
    setTheme(current => {
      if (
        current === "light"
      ) {
        return "dark";
      }

      return "light";
    });
  }


  /* =======================================================
     CURRENT PAGE
  ======================================================= */

  const currentPage =
    visibleMenuItems.find(
      item =>
        isItemActive(
          item.path
        )
    );

  const isWorkspaceModule = !(
    role === ROLES.ADMIN &&
    location.pathname === "/dashboard"
  );

  const moduleTitle =
    currentPage?.label ||
    location.pathname
      .split("/")
      .filter(Boolean)
      .at(-1)
      ?.replace(/-/g, " ")
      .replace(/\b\w/g, character => character.toUpperCase()) ||
    "Workspace";

  const moduleGroup =
    currentPage?.group || "Workspace";

  const availableModuleCount =
    visibleMenuItems.filter(
      item =>
        item.group !== "Account" &&
        item.group !== "Overview"
    ).length;

  const currentDate = new Intl.DateTimeFormat(
    "en-US",
    { weekday: "short", month: "short", day: "numeric", year: "numeric" }
  ).format(new Date());


  return (
    <div
      className={`sims-app${isWorkspaceModule ? " sims-module-workspace" : ""}`}
      data-route={location.pathname}
      data-role={role.toLowerCase()}
    >

      {/* =================================================
          MOBILE OVERLAY
      ================================================= */}

      {sidebarOpen && (
        <div
          className="sims-mobile-overlay"
          onClick={() =>
            setSidebarOpen(false)
          }
        />
      )}


      {/* =================================================
          ONE LEFT SIDEBAR  (BLACK)
      ================================================= */}

      <aside
        className={`
          sims-sidebar
          ${role === ROLES.STUDENT ? "sims-sidebar-student" : ""}
          ${sidebarCollapsed
            ? "is-collapsed"
            : ""}
          ${sidebarOpen
            ? "is-open"
            : ""}
        `}
      >

        {/* BRAND */}

        <div className="sims-brand">

          <button
            type="button"
            className="sims-brand-logo"
            onClick={() =>
              navigateTo(
                "/dashboard"
              )
            }
          >
            SIMS
          </button>

          {!sidebarCollapsed && (
            <div className="sims-brand-info">

              <strong>
                SIMS
              </strong>

              <span>
                Student Information
                Management System
              </span>

            </div>
          )}

          <button
            type="button"
            className="sims-collapse-button"
            onClick={() =>
              setSidebarCollapsed(
                value => !value
              )
            }
            title={
              sidebarCollapsed
                ? "Expand sidebar"
                : "Collapse sidebar"
            }
          >
            <Icon
              name={
                sidebarCollapsed
                  ? "chevronRight"
                  : "chevronLeft"
              }
              size={16}
            />
          </button>

        </div>


        {/* SEARCH */}

        {!sidebarCollapsed && (
          <button
            type="button"
            className="sims-sidebar-search"
            onClick={() =>
              setCommandOpen(true)
            }
          >

            <Icon
              name="search"
              size={16}
            />

            <span>
              Search SIMS
            </span>

            <kbd>
              Ctrl K
            </kbd>

          </button>
        )}


        {/* NAVIGATION */}

        <nav
          className="sims-navigation"
          aria-label="Main navigation"
        >

          {groupedMenu.map(
            ({ group, items }) => (
              <div
                className="sims-nav-group"
                key={group}
              >

                {!sidebarCollapsed && (
                  <div className="sims-nav-group-title">
                    {group}
                  </div>
                )}

                {items.map(item => {
                  const active =
                    isItemActive(
                      item.path
                    );

                  const favorite =
                    favorites.includes(
                      item.path
                    );

                  return (
                    <div
                      className={`sims-nav-row ${item.path === "/penalty-registrations" ? "sims-nav-row-penalty" : ""} ${item.path === "/academic-terms" ? "sims-nav-row-academic-terms" : ""} ${item.path === "/dashboard" ? "sims-nav-row-dashboard" : ""}`}
                      key={
                        item.path
                      }
                    >

                      <NavLink
                        to={
                          item.path
                        }
                        title={
                          sidebarCollapsed
                            ? item.label
                            : undefined
                        }
                        className={`
                          sims-nav-link
                          ${active
                            ? "active"
                            : ""}
                          ${item.path === "/penalty-registrations"
                            ? "sims-nav-link-penalty"
                            : ""}
                          ${item.path === "/academic-terms"
                            ? "sims-nav-link-academic-terms"
                            : ""}
                          ${item.path === "/dashboard"
                            ? "sims-nav-link-dashboard"
                            : ""}
                        `}
                      >

                        <span className={`sims-nav-icon ${item.path === "/penalty-registrations" ? "sims-nav-icon-penalty" : ""} ${item.path === "/academic-terms" ? "sims-nav-icon-academic-terms" : ""} ${item.path === "/dashboard" ? "sims-nav-icon-dashboard" : ""}`}>
                          {item.path === "/penalty-registrations" ? (
                            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                              <path d="M10.25 4.8 2.9 17.65a1.85 1.85 0 0 0 1.6 2.75h15a1.85 1.85 0 0 0 1.6-2.75L13.75 4.8a2.02 2.02 0 0 0-3.5 0Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
                              <path d="M12 9v4.4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                              <circle cx="12" cy="16.7" r=".9" fill="currentColor" />
                            </svg>
                          ) : item.icon}
                        </span>

                        {!sidebarCollapsed && (
                          <span className="sims-nav-label">
                            {item.label}
                          </span>
                        )}
                        {!sidebarCollapsed && item.path === "/penalty-registrations" && (
                          <span className="sims-nav-badge-penalty">Late</span>
                        )}
                        {!sidebarCollapsed && item.path === "/academic-terms" && (
                          <span className="sims-nav-badge-academic-terms">Setup</span>
                        )}
                        {!sidebarCollapsed && item.path === "/dashboard" && (
                          <span className="sims-nav-badge-dashboard">Home</span>
                        )}

                      </NavLink>


                      {!sidebarCollapsed && (
                        <button
                          type="button"
                          className={`
                            sims-favorite
                            ${favorite
                              ? "active"
                              : ""}
                          `}
                          onClick={() =>
                            toggleFavorite(
                              item.path
                            )
                          }
                          title={
                            favorite
                              ? "Remove favorite"
                              : "Add favorite"
                          }
                        >

                          <Icon
                            name="star"
                            size={12}
                          />

                        </button>
                      )}

                    </div>
                  );
                })}

              </div>
            )
          )}

        </nav>


        {/* SIDEBAR USER */}

        <div className="sims-sidebar-footer">

          <div className="sims-sidebar-user">

            <ProfileAvatar
              className="sims-avatar"
              userId={user?.id}
              initials={initials}
            />

            {!sidebarCollapsed && (
              <div className="sims-sidebar-user-info">

                <strong>
                  {fullName}
                </strong>

                <span>
                  {roleLabel}
                </span>

              </div>
            )}

          </div>


          {!sidebarCollapsed && (
            <button
              type="button"
              className="sims-sidebar-logout"
              onClick={
                handleLogout
              }
            >

              <Icon
                name="logout"
                size={15}
              />

              Sign out

            </button>
          )}

        </div>

      </aside>


      {/* =================================================
          MAIN
      ================================================= */}

      <div
        className={`
          sims-main
          ${sidebarCollapsed
            ? "sidebar-small"
            : ""}
        `}
      >

        {/* =================================================
            HEADER
        ================================================= */}

        <header className="sims-header">

          <div className="sims-header-left">

            <button
              type="button"
              className="sims-mobile-menu"
              onClick={() =>
                setSidebarOpen(true)
              }
            >
              <Icon
                name="menu"
                size={20}
              />
            </button>


            <div className="sims-header-page">

              <div className="sims-breadcrumb">
                <span>
                  SIMS
                </span>

                <span>
                  /
                </span>

                <strong>
                  {currentPage?.label ||
                    "Dashboard"}
                </strong>
              </div>

              <div className="sims-header-subtitle">
                Mekdela Amba University
              </div>

            </div>

          </div>


          {/* HEADER ACTIONS */}

          <div className="sims-header-actions">

            {/* SEARCH */}

            <button
              type="button"
              className="sims-header-search"
              onClick={() =>
                setCommandOpen(true)
              }
            >

              <Icon
                name="search"
                size={16}
              />

              <span>
                Search
              </span>

              <kbd>
                Ctrl K
              </kbd>

            </button>


            {/* THEME */}

            <button
              type="button"
              className="sims-header-icon"
              onClick={
                toggleTheme
              }
              title="Toggle theme"
            >

              <Icon
                name={
                  theme ===
                  "dark"
                    ? "moon"
                    : "sun"
                }
                size={17}
              />

            </button>


            {/* LIVE PRIVATE MESSAGE INBOX */}
            <MessageInboxPopover />


            {/* USER */}

            <button
              type="button"
              className="sims-header-user"
              onClick={() =>
                setUserMenuOpen(
                  value =>
                    !value
                )
              }
            >

              <ProfileAvatar
                className="sims-header-avatar"
                userId={user?.id}
                initials={initials}
              />

              <div className="sims-header-user-info">

                <strong>
                  {fullName}
                </strong>

                <span>
                  {roleLabel}
                </span>

              </div>

              <Icon
                name="chevronDown"
                size={13}
              />

            </button>

          </div>

        </header>


        {/* =================================================
            USER DROPDOWN
        ================================================= */}

        {userMenuOpen && (
          <div className="sims-user-dropdown">

            <div className="sims-user-dropdown-header">

              <ProfileAvatar
                className="sims-dropdown-avatar"
                userId={user?.id}
                initials={initials}
              />

              <div>
                <strong>
                  {fullName}
                </strong>

                <span>
                  {roleLabel}
                </span>
              </div>

            </div>


            <button
              type="button"
              onClick={() =>
                navigateTo(
                  "/profile"
                )
              }
            >

              <Icon
                name="user"
                size={15}
              />

              My Profile

            </button>


            <button
              type="button"
              onClick={
                toggleTheme
              }
            >

              <Icon
                name={
                  theme ===
                  "dark"
                    ? "moon"
                    : "sun"
                }
                size={15}
              />

              Change theme

            </button>


            {role ===
              ROLES.ADMIN && (
              <button
                type="button"
                onClick={() =>
                  navigateTo(
                    "/users"
                  )
                }
              >

                <Icon
                  name="settings"
                  size={15}
                />

                User Management

              </button>
            )}


            <div className="sims-dropdown-divider" />


            <button
              type="button"
              className="danger"
              onClick={
                handleLogout
              }
            >

              <Icon
                name="logout"
                size={15}
              />

              Sign out

            </button>

          </div>
        )}


        {/* =================================================
            CONTENT
        ================================================= */}

        <main className="sims-content">
          {isWorkspaceModule && (
            <section className="sims-module-overview" aria-label={`${moduleTitle} workspace overview`}>
              <div className="sims-module-breadcrumb">
                <button type="button" onClick={() => navigateTo("/dashboard")}>Home</button>
                <span aria-hidden="true">/</span>
                <span>{moduleGroup}</span>
                <span aria-hidden="true">/</span>
                <strong>{moduleTitle}</strong>
              </div>

              <div className="sims-module-overview-grid">
                <article className="sims-module-metric module-metric-indigo">
                  <span className="sims-module-metric-icon" aria-hidden="true">▦</span>
                  <div>
                    <span className="sims-module-metric-label">CURRENT MODULE</span>
                    <strong>{moduleTitle}</strong>
                    <small>{moduleGroup}</small>
                  </div>
                  <span className="sims-module-metric-mark" aria-hidden="true">↗</span>
                </article>

                <article className="sims-module-metric module-metric-blue">
                  <span className="sims-module-metric-icon" aria-hidden="true">◉</span>
                  <div>
                    <span className="sims-module-metric-label">SIGNED-IN ROLE</span>
                    <strong>{roleLabel}</strong>
                    <small>Role-based access</small>
                  </div>
                  <span className="sims-module-metric-mark" aria-hidden="true">✓</span>
                </article>

                <article className="sims-module-metric module-metric-amber">
                  <span className="sims-module-metric-icon" aria-hidden="true">⌘</span>
                  <div>
                    <span className="sims-module-metric-label">AVAILABLE MODULES</span>
                    <strong>{availableModuleCount}</strong>
                    <small>Based on your permissions</small>
                  </div>
                  <span className="sims-module-metric-mark" aria-hidden="true">→</span>
                </article>

                <article className="sims-module-metric module-metric-rose">
                  <span className="sims-module-metric-icon" aria-hidden="true">◷</span>
                  <div>
                    <span className="sims-module-metric-label">TODAY</span>
                    <strong>{currentDate}</strong>
                    <small>Mekdela Amba University</small>
                  </div>
                  <span className="sims-module-metric-mark" aria-hidden="true">•</span>
                </article>
              </div>
            </section>
          )}
          <Outlet />
        </main>


        {/* =================================================
            FOOTER
        ================================================= */}

        <footer className="sims-footer">

          <span>
            ©{" "}
            {new Date().getFullYear()}
            {" "}
            Mekdela Amba University
          </span>

          <span>
            Student Information Management
            System
          </span>

        </footer>

      </div>


      {/* =================================================
          COMMAND PALETTE
      ================================================= */}

      <CommandPalette
        open={commandOpen}
        onClose={() =>
          setCommandOpen(false)
        }
        items={
          visibleMenuItems
        }
        onNavigate={
          navigateTo
        }
      />

    </div>
  );
}


/* =========================================================
   CSS
========================================================= */

const styles = `
:root {
  --sims-sidebar: 278px;
  --sims-sidebar-small: 78px;

  --sims-primary: #2563eb;
  --sims-primary-dark: #1d4ed8;

  --sims-bg: #f5f7fb;
  --sims-surface: #ffffff;
  --sims-surface-soft: #f8fafc;

  --sims-border: #e2e8f0;

  --sims-text: #0f172a;
  --sims-text-soft: #64748b;
  --sims-text-muted: #94a3b8;

  /* SIDEBAR IS NOW PURE BLACK */
  --sims-sidebar-bg: #000000;
  --sims-sidebar-soft: #0a0a0a;

  --sims-danger: #ef4444;
}


/* =========================================================
   RESET
========================================================= */

.sims-app,
.sims-app * {
  box-sizing: border-box;
}

.sims-app button,
.sims-app input {
  font: inherit;
}


/* =========================================================
   APP
========================================================= */

.sims-app {
  min-height: 100vh;

  background:
    var(--sims-bg);

  color:
    var(--sims-text);

  font-family:
    Inter,
    ui-sans-serif,
    system-ui,
    -apple-system,
    BlinkMacSystemFont,
    "Segoe UI",
    sans-serif;
}


/* =========================================================
   SIDEBAR  (PURE BLACK)
========================================================= */

.sims-sidebar {
  position: fixed;

  inset:
    0 auto 0 0;

  width:
    var(--sims-sidebar);

  display:
    flex;

  flex-direction:
    column;

  /* PURE BLACK BACKGROUND */
  background:
    #000000;

  color:
    #ffffff;

  z-index:
    100;

  border-right:
    1px solid
    rgba(255,255,255,.06);

  box-shadow:
    8px 0 35px
    rgba(0,0,0,.35);

  transition:
    width .25s
    cubic-bezier(.4,0,.2,1);
}

.sims-sidebar.is-collapsed {
  width:
    var(--sims-sidebar-small);
}


/* =========================================================
   BRAND
========================================================= */

.sims-brand {
  height:
    76px;

  padding:
    0 14px;

  display:
    flex;

  align-items:
    center;

  gap:
    11px;

  border-bottom:
    1px solid
    rgba(255,255,255,.08);
}

.sims-brand-logo {
  width:
    43px;

  height:
    43px;

  min-width:
    43px;

  border:
    0;

  border-radius:
    12px;

  display:
    grid;

  place-items:
    center;

  background:
    linear-gradient(
      135deg,
      #2563eb,
      #4f46e5
    );

  color:
    #ffffff;

  font-size:
    11px;

  font-weight:
    900;

  cursor:
    pointer;

  box-shadow:
    0 8px 22px
    rgba(37,99,235,.28);

  transition:
    transform .18s ease;
}

.sims-brand-logo:hover {
  transform:
    scale(1.04);
}

.sims-brand-info {
  min-width:
    0;

  flex:
    1;

  display:
    flex;

  flex-direction:
    column;
}

.sims-brand-info strong {
  font-size:
    16px;

  letter-spacing:
    .3px;

  color:
    #ffffff;
}

.sims-brand-info span {
  margin-top:
    3px;

  color:
    #64748b;

  font-size:
    8px;

  line-height:
    1.4;
}

.sims-collapse-button {
  width:
    30px;

  height:
    30px;

  display:
    grid;

  place-items:
    center;

  border:
    1px solid
    #262626;

  border-radius:
    8px;

  background:
    #0a0a0a;

  color:
    #94a3b8;

  cursor:
    pointer;

  transition:
    all .18s ease;
}

.sims-collapse-button:hover {
  color:
    #ffffff;

  background:
    #171717;

  border-color:
    #404040;
}

.sims-sidebar.is-collapsed
.sims-collapse-button {
  margin:
    0 auto;
}


/* =========================================================
   SEARCH
========================================================= */

.sims-sidebar-search {
  height:
    42px;

  margin:
    14px;

  padding:
    0 10px;

  display:
    flex;

  align-items:
    center;

  gap:
    8px;

  border:
    1px solid
    #1f1f1f;

  border-radius:
    9px;

  background:
    #0a0a0a;

  color:
    #94a3b8;

  cursor:
    pointer;

  text-align:
    left;

  transition:
    all .18s ease;
}

.sims-sidebar-search:hover {
  border-color:
    #2563eb;

  color:
    #ffffff;

  background:
    #141414;
}

.sims-sidebar-search span {
  flex:
    1;

  font-size:
    10px;
}

.sims-sidebar-search kbd {
  padding:
    3px 5px;

  border:
    1px solid
    #262626;

  border-radius:
    4px;

  color:
    #64748b;

  font-size:
    7px;
}


/* =========================================================
   NAVIGATION
========================================================= */

.sims-navigation {
  flex:
    1;

  min-height:
    0;

  overflow-y:
    auto;

  overflow-x:
    hidden;

  padding:
    5px 10px;

  scrollbar-width:
    thin;
}

.sims-navigation::-webkit-scrollbar {
  width:
    4px;
}

.sims-navigation::-webkit-scrollbar-thumb {
  background:
    #262626;

  border-radius:
    99px;
}

.sims-nav-group {
  margin-bottom:
    13px;
}

.sims-nav-group-title {
  padding:
    7px 9px 6px;

  color:
    #64748b;

  font-size:
    8px;

  font-weight:
    800;

  text-transform:
    uppercase;

  letter-spacing:
    .11em;
}


/* =========================================================
   NAV ROW
========================================================= */

.sims-nav-row {
  position:
    relative;

  display:
    flex;

  align-items:
    center;
}


/* =========================================================
   NAV LINK
========================================================= */

.sims-nav-link {
  position:
    relative;

  flex:
    1;

  min-width:
    0;

  min-height:
    40px;

  display:
    flex;

  align-items:
    center;

  gap:
    10px;

  padding:
    0 9px;

  margin-bottom:
    2px;

  border-radius:
    9px;

  color:
    #94a3b8;

  text-decoration:
    none;

  font-size:
    11px;

  transition:
    all .16s ease;
}

.sims-nav-link:hover {
  color:
    #ffffff;

  background:
    rgba(37,99,235,.16);

  transform:
    translateX(2px);
}

.sims-nav-link.active {
  color:
    #ffffff;

  background:
    linear-gradient(
      90deg,
      #2563eb,
      #1d4ed8
    );

  font-weight:
    700;

  box-shadow:
    0 6px 15px
    rgba(37,99,235,.28);
}

.sims-nav-link.active::before {
  content:
    "";

  position:
    absolute;

  left:
    -10px;

  top:
    7px;

  bottom:
    7px;

  width:
    3px;

  border-radius:
    0 5px 5px 0;

  background:
    #60a5fa;
}


/* =========================================================
   NAV ICON
========================================================= */

.sims-nav-icon {
  width:
    30px;

  min-width:
    30px;

  height:
    30px;

  display:
    grid;

  place-items:
    center;

  border-radius:
    8px;

  font-size:
    14px;

  background:
    rgba(255,255,255,.05);

  transition:
    all .16s ease;
}

.sims-nav-link.active
.sims-nav-icon {
  background:
    rgba(255,255,255,.16);
}

.sims-nav-label {
  min-width:
    0;

  overflow:
    hidden;

  white-space:
    nowrap;

  text-overflow:
    ellipsis;
}


/* =========================================================
   FAVORITES
========================================================= */

.sims-favorite {
  width:
    25px;

  height:
    25px;

  margin-left:
    2px;

  display:
    grid;

  place-items:
    center;

  border:
    0;

  border-radius:
    6px;

  background:
    transparent;

  color:
    #525252;

  cursor:
    pointer;

  opacity:
    0;

  transition:
    all .15s ease;
}

.sims-nav-row:hover
.sims-favorite {
  opacity:
    1;
}

.sims-favorite:hover,
.sims-favorite.active {
  color:
    #f59e0b;

  background:
    rgba(245,158,11,.1);
}

.sims-favorite.active {
  opacity:
    1;
}


/* =========================================================
   SIDEBAR FOOTER
========================================================= */

.sims-sidebar-footer {
  padding:
    11px;

  border-top:
    1px solid
    rgba(255,255,255,.08);

  background:
    #000000;
}

.sims-sidebar-user {
  display:
    flex;

  align-items:
    center;

  gap:
    9px;

  padding:
    7px;

  border-radius:
    9px;

  background:
    #0a0a0a;
}

.sims-avatar {
  width:
    36px;

  height:
    36px;

  min-width:
    36px;

  display:
    grid;

  place-items:
    center;

  border-radius:
    10px;

  background:
    linear-gradient(
      135deg,
      #2563eb,
      #4f46e5
    );

  color:
    #ffffff;

  font-size:
    10px;

  font-weight:
    800;
}

.sims-sidebar-user-info {
  min-width:
    0;

  display:
    flex;

  flex-direction:
    column;
}

.sims-sidebar-user-info strong {
  overflow:
    hidden;

  white-space:
    nowrap;

  text-overflow:
    ellipsis;

  color:
    #ffffff;

  font-size:
    10px;
}

.sims-sidebar-user-info span {
  margin-top:
    3px;

  color:
    #64748b;

  font-size:
    8px;
}

.sims-sidebar-logout {
  width:
    100%;

  height:
    35px;

  margin-top:
    6px;

  display:
    flex;

  align-items:
    center;

  justify-content:
    center;

  gap:
    7px;

  border:
    1px solid
    #1f1f1f;

  border-radius:
    8px;

  background:
    #0a0a0a;

  color:
    #94a3b8;

  cursor:
    pointer;

  font-size:
    10px;

  transition:
    all .15s ease;
}

.sims-sidebar-logout:hover {
  color:
    #fca5a5;

  border-color:
    rgba(239,68,68,.35);

  background:
    rgba(239,68,68,.08);
}


/* =========================================================
   COLLAPSED SIDEBAR
========================================================= */

.sims-sidebar.is-collapsed
.sims-brand {
  justify-content:
    center;

  padding:
    0 10px;
}

.sims-sidebar.is-collapsed
.sims-brand-info,
.sims-sidebar.is-collapsed
.sims-sidebar-search,
.sims-sidebar.is-collapsed
.sims-nav-group-title,
.sims-sidebar.is-collapsed
.sims-nav-label,
.sims-sidebar.is-collapsed
.sims-favorite,
.sims-sidebar.is-collapsed
.sims-sidebar-user-info,
.sims-sidebar.is-collapsed
.sims-sidebar-logout {
  display:
    none;
}

.sims-sidebar.is-collapsed
.sims-nav-link {
  justify-content:
    center;

  padding:
    0;
}

.sims-sidebar.is-collapsed
.sims-nav-icon {
  width:
    35px;

  height:
    35px;
}


/* =========================================================
   MAIN
========================================================= */

.sims-main {
  min-height:
    100vh;

  margin-left:
    var(--sims-sidebar);

  display:
    flex;

  flex-direction:
    column;

  min-width:
    0;

  transition:
    margin-left .25s
    cubic-bezier(.4,0,.2,1);
}

.sims-main.sidebar-small {
  margin-left:
    var(--sims-sidebar-small);
}


/* =========================================================
   HEADER
========================================================= */

.sims-header {
  position:
    sticky;

  top:
    0;

  z-index:
    50;

  min-height:
    70px;

  display:
    flex;

  align-items:
    center;

  justify-content:
    space-between;

  gap:
    20px;

  padding:
    0 25px;

  background:
    rgba(255,255,255,.92);

  border-bottom:
    1px solid
    var(--sims-border);

  backdrop-filter:
    blur(15px);
}

.sims-header-left {
  display:
    flex;

  align-items:
    center;

  min-width:
    0;
}

.sims-header-page {
  min-width:
    0;
}

.sims-breadcrumb {
  display:
    flex;

  align-items:
    center;

  gap:
    7px;

  color:
    #94a3b8;

  font-size:
    10px;
}

.sims-breadcrumb strong {
  color:
    #334155;
}

.sims-header-subtitle {
  margin-top:
    4px;

  color:
    #94a3b8;

  font-size:
    9px;
}

.sims-mobile-menu {
  display:
    none;

  width:
    38px;

  height:
    38px;

  margin-right:
    9px;

  place-items:
    center;

  border:
    1px solid
    #dbe2ea;

  border-radius:
    9px;

  background:
    #ffffff;

  color:
    #334155;

  cursor:
    pointer;
}


/* =========================================================
   HEADER ACTIONS
========================================================= */

.sims-header-actions {
  display:
    flex;

  align-items:
    center;

  gap:
    6px;
}

.sims-header-search {
  height:
    37px;

  display:
    flex;

  align-items:
    center;

  gap:
    7px;

  padding:
    0 10px;

  border:
    1px solid
    var(--sims-border);

  border-radius:
    8px;

  background:
    #ffffff;

  color:
    #64748b;

  cursor:
    pointer;

  font-size:
    10px;
}

.sims-header-search:hover {
  color:
    var(--sims-primary);

  border-color:
    #93c5fd;
}

.sims-header-search kbd {
  padding:
    3px 5px;

  border:
    1px solid
    #e2e8f0;

  border-radius:
    4px;

  background:
    #f8fafc;

  font-size:
    7px;
}

.sims-header-icon {
  position:
    relative;

  width:
    37px;

  height:
    37px;

  display:
    grid;

  place-items:
    center;

  border:
    1px solid
    var(--sims-border);

  border-radius:
    8px;

  background:
    #ffffff;

  color:
    #64748b;

  cursor:
    pointer;
}

.sims-header-icon:hover {
  color:
    var(--sims-primary);

  border-color:
    #93c5fd;

  background:
    #eff6ff;
}

.sims-notification span {
  position:
    absolute;

  top:
    -5px;

  right:
    -5px;

  min-width:
    15px;

  height:
    15px;

  display:
    grid;

  place-items:
    center;

  border-radius:
    50%;

  background:
    #ef4444;

  color:
    #ffffff;

  border:
    2px solid
    #ffffff;

  font-size:
    7px;

  font-weight:
    800;
}


/* =========================================================
   HEADER USER
========================================================= */

.sims-header-user {
  height:
    42px;

  display:
    flex;

  align-items:
    center;

  gap:
    8px;

  padding:
    3px 8px 3px 3px;

  border:
    1px solid
    transparent;

  border-radius:
    999px;

  background:
    transparent;

  cursor:
    pointer;
}

.sims-header-user:hover {
  background:
    #f8fafc;

  border-color:
    #e2e8f0;
}

.sims-header-avatar {
  width:
    34px;

  height:
    34px;

  display:
    grid;

  place-items:
    center;

  border-radius:
    50%;

  background:
    linear-gradient(
      135deg,
      #2563eb,
      #4f46e5
    );

  color:
    #ffffff;

  font-size:
    9px;

  font-weight:
    800;
}

.sims-header-user-info {
  min-width:
    0;

  display:
    flex;

  flex-direction:
    column;

  align-items:
    flex-start;
}

.sims-header-user-info strong {
  max-width:
    140px;

  overflow:
    hidden;

  white-space:
    nowrap;

  text-overflow:
    ellipsis;

  color:
    #334155;

  font-size:
    10px;
}

.sims-header-user-info span {
  margin-top:
    2px;

  color:
    #94a3b8;

  font-size:
    8px;
}


/* =========================================================
   USER DROPDOWN
========================================================= */

.sims-user-dropdown {
  position:
    fixed;

  top:
    60px;

  right:
    20px;

  width:
    230px;

  z-index:
    200;

  padding:
    7px;

  background:
    #ffffff;

  border:
    1px solid
    #e2e8f0;

  border-radius:
    12px;

  box-shadow:
    0 20px 50px
    rgba(15,23,42,.15);

  animation:
    simsDropdown .16s ease;
}

@keyframes simsDropdown {
  from {
    opacity: 0;
    transform:
      translateY(-5px)
      scale(.98);
  }

  to {
    opacity: 1;
    transform:
      translateY(0)
      scale(1);
  }
}

.sims-user-dropdown-header {
  display:
    flex;

  align-items:
    center;

  gap:
    9px;

  padding:
    9px;

  margin-bottom:
    3px;
}

.sims-dropdown-avatar {
  width:
    36px;

  height:
    36px;

  display:
    grid;

  place-items:
    center;

  border-radius:
    10px;

  background:
    linear-gradient(
      135deg,
      #2563eb,
      #4f46e5
    );

  color:
    #ffffff;

  font-size:
    10px;

  font-weight:
    800;
}

.sims-user-dropdown-header strong {
  display:
    block;

  color:
    #1e293b;

  font-size:
    11px;
}

.sims-user-dropdown-header span {
  display:
    block;

  margin-top:
    3px;

  color:
    #94a3b8;

  font-size:
    8px;
}

.sims-user-dropdown > button {
  width:
    100%;

  height:
    37px;

  display:
    flex;

  align-items:
    center;

  gap:
    9px;

  padding:
    0 10px;

  border:
    0;

  border-radius:
    8px;

  background:
    transparent;

  color:
    #64748b;

  cursor:
    pointer;

  text-align:
    left;

  font-size:
    10px;
}

.sims-user-dropdown > button:hover {
  color:
    #2563eb;

  background:
    #eff6ff;
}

.sims-user-dropdown
button.danger {
  color:
    #dc2626;
}

.sims-user-dropdown
button.danger:hover {
  background:
    #fef2f2;
}

.sims-dropdown-divider {
  height:
    1px;

  margin:
    5px 3px;

  background:
    #e2e8f0;
}


/* =========================================================
   CONTENT
========================================================= */

.sims-content {
  flex:
    1;

  min-width:
    0;

  min-height:
    calc(100vh - 70px);

  padding:
    24px;
}


/* =========================================================
   FOOTER
========================================================= */

.sims-footer {
  min-height:
    48px;

  display:
    flex;

  align-items:
    center;

  justify-content:
    space-between;

  gap:
    15px;

  padding:
    0 24px;

  border-top:
    1px solid
    #e2e8f0;

  background:
    #ffffff;

  color:
    #94a3b8;

  font-size:
    8px;
}


/* =========================================================
   COMMAND PALETTE
========================================================= */

.sims-command-overlay {
  position:
    fixed;

  inset:
    0;

  z-index:
    999;

  display:
    flex;

  justify-content:
    center;

  align-items:
    flex-start;

  padding-top:
    12vh;

  background:
    rgba(15,23,42,.5);

  backdrop-filter:
    blur(5px);
}

.sims-command {
  width:
    min(620px, calc(100vw - 25px));

  max-height:
    70vh;

  overflow:
    hidden;

  background:
    #ffffff;

  border:
    1px solid
    #e2e8f0;

  border-radius:
    15px;

  box-shadow:
    0 30px 80px
    rgba(15,23,42,.22);
}

.sims-command-search {
  height:
    58px;

  display:
    flex;

  align-items:
    center;

  gap:
    10px;

  padding:
    0 15px;

  border-bottom:
    1px solid
    #e2e8f0;

  color:
    #94a3b8;
}

.sims-command-search input {
  flex:
    1;

  min-width:
    0;

  border:
    0;

  outline:
    0;

  color:
    #0f172a;

  font-size:
    13px;
}

.sims-command-search kbd {
  padding:
    3px 6px;

  border:
    1px solid
    #e2e8f0;

  border-radius:
    4px;

  font-size:
    8px;
}

.sims-command-results {
  max-height:
    calc(70vh - 58px);

  overflow-y:
    auto;

  padding:
    7px;
}

.sims-command-item {
  width:
    100%;

  min-height:
    48px;

  display:
    flex;

  align-items:
    center;

  gap:
    10px;

  padding:
    6px 9px;

  border:
    0;

  border-radius:
    9px;

  background:
    transparent;

  color:
    #0f172a;

  cursor:
    pointer;

  text-align:
    left;
}

.sims-command-item:hover {
  background:
    #eff6ff;

  color:
    #2563eb;
}

.sims-command-icon {
  width:
    32px;

  height:
    32px;

  display:
    grid;

  place-items:
    center;

  border-radius:
    8px;

  background:
    #f8fafc;

  font-size:
    14px;
}

.sims-command-text {
  display:
    flex;

  flex-direction:
    column;
}

.sims-command-text strong {
  font-size:
    11px;
}

.sims-command-text small {
  margin-top:
    3px;

  color:
    #94a3b8;

  font-size:
    8px;
}

.sims-command-empty {
  padding:
    35px 15px;

  text-align:
    center;

  color:
    #94a3b8;

  font-size:
    11px;
}


/* =========================================================
   MOBILE
========================================================= */

.sims-mobile-overlay {
  display:
    none;
}

@media (max-width: 900px) {

  .sims-sidebar {
    transform:
      translateX(-100%);

    width:
      278px;
  }

  .sims-sidebar.is-open {
    transform:
      translateX(0);
  }

  .sims-sidebar.is-collapsed {
    width:
      278px;
  }

  .sims-sidebar.is-collapsed
  .sims-brand-info,
  .sims-sidebar.is-collapsed
  .sims-sidebar-search,
  .sims-sidebar.is-collapsed
  .sims-nav-group-title,
  .sims-sidebar.is-collapsed
  .sims-nav-label,
  .sims-sidebar.is-collapsed
  .sims-favorite,
  .sims-sidebar.is-collapsed
  .sims-sidebar-user-info,
  .sims-sidebar.is-collapsed
  .sims-sidebar-logout {
    display:
      initial;
  }

  .sims-sidebar.is-collapsed
  .sims-nav-link {
    justify-content:
      flex-start;

    padding:
      0 9px;
  }

  .sims-sidebar.is-collapsed
  .sims-nav-icon {
    width:
      30px;

    height:
      30px;
  }

  .sims-main,
  .sims-main.sidebar-small {
    margin-left:
      0;
  }

  .sims-mobile-menu {
    display:
      grid;
  }

  .sims-mobile-overlay {
    position:
      fixed;

    inset:
      0;

    display:
      block;

    z-index:
      90;

    background:
      rgba(15,23,42,.5);

    backdrop-filter:
      blur(3px);
  }

  .sims-collapse-button {
    display:
      none;
  }

  .sims-header {
    padding:
      0 16px;
  }

}


/* =========================================================
   TABLET
========================================================= */

@media (max-width: 720px) {

  .sims-header-search span,
  .sims-header-search kbd {
    display:
      none;
  }

  .sims-header-search {
    width:
      37px;

    padding:
      0;

    justify-content:
      center;
  }

  .sims-header-user-info,
  .sims-header-user > svg {
    display:
      none;
  }

  .sims-header-actions {
    gap:
      4px;
  }

}


/* =========================================================
   PHONE
========================================================= */

@media (max-width: 520px) {

  .sims-header {
    min-height:
      60px;

    padding:
      0 10px;
  }

  .sims-header-subtitle {
    display:
      none;
  }

  .sims-breadcrumb {
    font-size:
      9px;
  }

  .sims-header-icon {
    width:
      34px;

    height:
      34px;
  }

  .sims-header-avatar {
    width:
      31px;

    height:
      31px;
  }

  .sims-content {
    padding:
      14px;
  }

  .sims-footer {
    min-height:
      auto;

    flex-direction:
      column;

    align-items:
      flex-start;

    padding:
      13px;
  }

  .sims-user-dropdown {
    left:
      10px;

    right:
      10px;

    top:
      55px;

    width:
      auto;
  }

}


/* =========================================================
   FOCUS
========================================================= */

.sims-app button:focus-visible,
.sims-app a:focus-visible,
.sims-app input:focus-visible {
  outline:
    2px solid
    #60a5fa;

  outline-offset:
    2px;
}


/* =========================================================
   DARK MODE
========================================================= */

:root[data-theme="dark"] {
  --sims-bg:
    #0b1120;

  --sims-surface:
    #111827;

  --sims-border:
    #263244;

  --sims-text:
    #f1f5f9;
}

:root[data-theme="dark"]
.sims-app {
  background:
    #0b1120;
}

:root[data-theme="dark"]
.sims-header {
  background:
    rgba(17,24,39,.94);

  border-color:
    #263244;
}

:root[data-theme="dark"]
.sims-header-search,
:root[data-theme="dark"]
.sims-header-icon {
  background:
    #111827;

  border-color:
    #263244;

  color:
    #cbd5e1;
}

:root[data-theme="dark"]
.sims-header-user:hover {
  background:
    #172033;

  border-color:
    #263244;
}

:root[data-theme="dark"]
.sims-header-user-info strong {
  color:
    #f1f5f9;
}

:root[data-theme="dark"]
.sims-breadcrumb strong {
  color:
    #f1f5f9;
}

:root[data-theme="dark"]
.sims-content {
  background:
    #0b1120;
}

:root[data-theme="dark"]
.sims-footer {
  background:
    #111827;

  border-color:
    #263244;
}

:root[data-theme="dark"]
.sims-user-dropdown,
:root[data-theme="dark"]
.sims-command {
  background:
    #111827;

  border-color:
    #263244;
}

:root[data-theme="dark"]
.sims-user-dropdown-header strong,
:root[data-theme="dark"]
.sims-command-item,
:root[data-theme="dark"]
.sims-command-search input {
  color:
    #f1f5f9;
}

:root[data-theme="dark"]
.sims-command-item:hover {
  background:
    rgba(37,99,235,.15);
}

:root[data-theme="dark"]
.sims-command-search {
  border-color:
    #263244;
}


/* =========================================================
   REDUCED MOTION
========================================================= */

@media (prefers-reduced-motion: reduce) {

  .sims-sidebar,
  .sims-main,
  .sims-nav-link,
  .sims-command,
  .sims-user-dropdown {
    transition:
      none !important;

    animation:
      none !important;
  }

}

/* =========================================================
   DYNAMIC MODULE WORKSPACE — deliberately excluded from /dashboard
========================================================= */
.sims-app.sims-module-workspace .sims-content {
  min-height: calc(100vh - 130px);
  padding: 0 clamp(18px, 2.1vw, 32px) 28px;
  background: #f3f5f9;
}

.sims-module-overview {
  width: min(100%, 1510px);
  margin: 0 auto;
  padding: 15px 0 18px;
}

.sims-module-breadcrumb {
  display: flex;
  align-items: center;
  gap: 9px;
  margin: 0 0 14px;
  color: #7d8796;
  font-size: 12px;
}

.sims-module-breadcrumb button {
  border: 0;
  padding: 0;
  background: transparent;
  color: #5550c8;
  font: inherit;
  text-decoration: underline;
  text-underline-offset: 2px;
}

.sims-module-breadcrumb strong {
  color: #2f3745;
  font-weight: 700;
}

.sims-module-overview-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 15px;
}

.sims-module-metric {
  position: relative;
  display: flex;
  min-height: 124px;
  align-items: flex-start;
  gap: 12px;
  overflow: hidden;
  padding: 19px 18px;
  border: 1px solid rgba(255, 255, 255, 0.24);
  border-radius: 9px;
  color: #fff;
  box-shadow: 0 8px 18px rgba(32, 42, 70, 0.12);
  transition: transform 180ms ease, box-shadow 180ms ease;
}

.sims-module-metric::after {
  position: absolute;
  right: -28px;
  bottom: -59px;
  width: 145px;
  height: 145px;
  border: 1px solid rgba(255, 255, 255, 0.18);
  border-radius: 50%;
  content: "";
  box-shadow: 0 0 0 17px rgba(255, 255, 255, 0.055), 0 0 0 35px rgba(255, 255, 255, 0.035);
  pointer-events: none;
}

.sims-module-metric:hover {
  transform: translateY(-2px);
  box-shadow: 0 13px 25px rgba(32, 42, 70, 0.17);
}

.module-metric-indigo { background: linear-gradient(135deg, #514ac7, #685bd9); }
.module-metric-blue { background: linear-gradient(135deg, #2389dc, #3b9cf0); }
.module-metric-amber { background: linear-gradient(135deg, #e7a10c, #f2b11e); }
.module-metric-rose { background: linear-gradient(135deg, #d94b55, #e85c61); }

.sims-module-metric-icon {
  z-index: 1;
  display: grid;
  width: 34px;
  height: 34px;
  flex: 0 0 34px;
  place-items: center;
  border: 1px solid rgba(255,255,255,.3);
  border-radius: 9px;
  background: rgba(255,255,255,.16);
  color: #fff;
  font-size: 17px;
  font-weight: 750;
}

.sims-module-metric > div {
  z-index: 1;
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 3px;
}

.sims-module-metric-label {
  color: rgba(255,255,255,.78);
  font-size: 9px;
  font-weight: 800;
  letter-spacing: .1em;
}

.sims-module-metric strong {
  overflow: hidden;
  color: #fff;
  font-size: clamp(17px, 1.35vw, 22px);
  font-weight: 800;
  line-height: 1.15;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.sims-module-metric small {
  color: rgba(255,255,255,.82);
  font-size: 10px;
}

.sims-module-metric-mark {
  z-index: 1;
  margin-left: auto;
  color: rgba(255,255,255,.82);
  font-size: 15px;
}

/* Give existing, data-backed module counters the same compact dashboard feel. */
.sims-app.sims-module-workspace .stat-card,
.sims-app.sims-module-workspace .freshman-stat-card {
  overflow: hidden;
  border: 1px solid rgba(255,255,255,.25) !important;
  border-radius: 9px !important;
  background: linear-gradient(135deg, #514ac7, #685bd9) !important;
  color: #fff !important;
  box-shadow: 0 8px 18px rgba(32, 42, 70, .12) !important;
}

.sims-app.sims-module-workspace .stat-card.blue { background: linear-gradient(135deg, #2389dc, #3b9cf0) !important; }
.sims-app.sims-module-workspace .stat-card.green,
.sims-app.sims-module-workspace .freshman-stat-card.approved { background: linear-gradient(135deg, #168b57, #27a96d) !important; }
.sims-app.sims-module-workspace .stat-card.orange,
.sims-app.sims-module-workspace .freshman-stat-card.pending { background: linear-gradient(135deg, #e7a10c, #f2b11e) !important; }
.sims-app.sims-module-workspace .stat-card.red,
.sims-app.sims-module-workspace .freshman-stat-card.rejected { background: linear-gradient(135deg, #d94b55, #e85c61) !important; }
.sims-app.sims-module-workspace .stat-card h3,
.sims-app.sims-module-workspace .stat-card strong,
.sims-app.sims-module-workspace .stat-card .stat-value,
.sims-app.sims-module-workspace .stat-card .stat-title,
.sims-app.sims-module-workspace .freshman-stat-card span,
.sims-app.sims-module-workspace .freshman-stat-card strong { color: #fff !important; }
.sims-app.sims-module-workspace .stat-card .stat-icon {
  border: 1px solid rgba(255,255,255,.26);
  background: rgba(255,255,255,.17) !important;
  color: #fff !important;
}

.sims-app.sims-module-workspace .page-container,
.sims-app.sims-module-workspace .students-page,
.sims-app.sims-module-workspace .freshman-applications-page,
.sims-app.sims-module-workspace .eligibility-page,
.sims-app.sims-module-workspace .faculty-grade-page,
.sims-app.sims-module-workspace .profile-page,
.sims-app.sims-module-workspace .registration-page,
.sims-app.sims-module-workspace .my-course-slips-page {
  width: min(100%, 1510px);
  padding-top: 7px;
}

.sims-app.sims-module-workspace .page-header,
.sims-app.sims-module-workspace .students-header,
.sims-app.sims-module-workspace .freshman-page-header,
.sims-app.sims-module-workspace .eligibility-page-header,
.sims-app.sims-module-workspace .faculty-grade-header,
.sims-app.sims-module-workspace .profile-page-header,
.sims-app.sims-module-workspace .registration-header,
.sims-app.sims-module-workspace .my-course-slips-header {
  border-radius: 9px;
  box-shadow: 0 2px 8px rgba(31, 43, 63, .05);
}

.sims-app.sims-module-workspace .content-card,
.sims-app.sims-module-workspace .table-card,
.sims-app.sims-module-workspace .freshman-table-card,
.sims-app.sims-module-workspace .students-table-card,
.sims-app.sims-module-workspace .eligibility-card,
.sims-app.sims-module-workspace .search-card {
  border-radius: 9px !important;
  box-shadow: 0 2px 8px rgba(31, 43, 63, .05) !important;
}

.sims-app.sims-module-workspace .table-wrapper,
.sims-app.sims-module-workspace .table-scroll {
  border-radius: 8px;
  background: #fff;
}

@media (max-width: 1050px) {
  .sims-module-overview-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}

@media (max-width: 620px) {
  .sims-app.sims-module-workspace .sims-content { padding: 0 12px 20px; }
  .sims-module-overview { padding: 12px 0 14px; }
  .sims-module-overview-grid { grid-template-columns: 1fr 1fr; gap: 8px; }
  .sims-module-metric { min-height: 105px; gap: 8px; padding: 13px 10px; }
  .sims-module-metric-icon { width: 28px; height: 28px; flex-basis: 28px; font-size: 14px; }
  .sims-module-metric-label { font-size: 8px; }
  .sims-module-metric strong { font-size: 15px; }
  .sims-module-metric small { font-size: 9px; }
  .sims-module-breadcrumb { gap: 6px; font-size: 10px; }
}

:root[data-theme="dark"] .sims-app.sims-module-workspace .sims-content { background: #0b1120; }
:root[data-theme="dark"] .sims-app.sims-module-workspace .sims-module-breadcrumb strong { color: #f1f5f9; }

/* Apply the selected theme to every screen rendered inside the application outlet. */
:root[data-theme="dark"] {
  color-scheme: dark;
  --modern-page: #0b1120;
  --modern-ink: #e5e7eb;
  --modern-muted: #a3afc2;
  --modern-surface: #111827;
  --modern-border: #263244;
  --modern-border-strong: #374151;
}
:root[data-theme="dark"] body,
:root[data-theme="dark"] #root {
  color: #e5e7eb !important;
  background: #080d18 !important;
}
:root[data-theme="dark"] .sims-app,
:root[data-theme="dark"] .sims-content,
:root[data-theme="dark"] .sims-footer {
  color: #e5e7eb !important;
  background: #0b1120 !important;
}
:root[data-theme="dark"] .sims-content :is(.students-page, .profile-page, .registration-page, .my-course-slips-page, .eligibility-page, .freshman-applications-page, .faculty-grade-page, .academic-layout, .page-container, .dashboard-page, .app-layout, .main-content) {
  color: #e5e7eb !important;
  background: #0b1120 !important;
}
:root[data-theme="dark"] .sims-content :is([class*="-card"], [class*="-panel"], [class*="-table"], [class*="-section"], [class*="-modal"], [class*="-header"], [class*="-container"], [class*="-form"], .card, .panel, .paper, .search-card) {
  color: #e5e7eb !important;
  background: #111827 !important;
  border-color: #263244 !important;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.18) !important;
}
:root[data-theme="dark"] .sims-content :is(h1, h2, h3, h4, h5, p, label, th, td, dt, dd, legend, caption) {
  color: #e5e7eb !important;
}
:root[data-theme="dark"] .sims-content :is(small, .muted, [class*="muted"], [class*="subtitle"], [class*="caption"], [class*="description"]) {
  color: #a3afc2 !important;
}
:root[data-theme="dark"] .sims-content :is(input, select, textarea) {
  color: #e5e7eb !important;
  background-color: #0b1120 !important;
  border-color: #374151 !important;
}
:root[data-theme="dark"] .sims-content :is(input, textarea)::placeholder {
  color: #8190a5 !important;
}
:root[data-theme="dark"] .sims-content table {
  color: #e5e7eb !important;
  background-color: #111827 !important;
}
:root[data-theme="dark"] .sims-content :is(thead, th) {
  background-color: #172033 !important;
  border-color: #263244 !important;
}
:root[data-theme="dark"] .sims-content :is(td, tr, tbody) {
  border-color: #263244 !important;
}
:root[data-theme="dark"] .sims-content tbody tr:hover {
  background-color: #172033 !important;
}
:root[data-theme="dark"] .sims-content a {
  color: #93c5fd;
}
:root[data-theme="dark"] .sims-content :is(.status, [class*="badge"], .status-dot, .status-indicator) {
  text-shadow: none;
}
:root[data-theme="dark"] .sims-content :is(button, [role="button"]):not([class*="primary"]):not([class*="submit"]):not([class*="danger"]):not([class*="success"]) {
  border-color: #374151;
}

/* Unified modern navy, sapphire and cyan theme for the authenticated app.
   Public Home and Login pages own their appearance outside .sims-app. */
.sims-app {
  --sims-primary: #4169e1;
  --sims-primary-dark: #3156c9;
  --sims-accent: #08a9c3;
  --sims-bg: #f3f6fb;
  --sims-surface: #ffffff;
  --sims-surface-soft: #f7f9fd;
  --sims-border: #dce5ef;
  --sims-text: #1d2b42;
  --sims-text-soft: #52657d;
  --sims-text-muted: #718198;
  --sims-sidebar-bg: #10213a;
  --sims-sidebar-soft: #192d4a;
  color: var(--sims-text) !important;
  background: var(--sims-bg) !important;
  font-family: 'DM Sans', Inter, ui-sans-serif, system-ui, sans-serif !important;
}
:root[data-theme="dark"] .sims-app {
  --sims-primary: #83a4ff;
  --sims-primary-dark: #6c91f2;
  --sims-accent: #43c4d7;
  --sims-bg: #0d1728;
  --sims-surface: #142137;
  --sims-surface-soft: #192943;
  --sims-border: #2b3e59;
  --sims-text: #e6edf7;
  --sims-text-soft: #b8c6d9;
  --sims-text-muted: #91a2b9;
  --sims-sidebar-bg: #091426;
  --sims-sidebar-soft: #13233c;
}
.sims-sidebar { color: #d7e3f2 !important; background: linear-gradient(180deg,#142744,#0b192e) !important; border-right-color: rgba(177,202,234,.14) !important; }
.sims-nav-group-title { color: #91a8c6 !important; }
.sims-nav-link { color: #d0dced !important; }
.sims-nav-link:hover { color: #ffffff !important; background: rgba(113,154,230,.12) !important; }
.sims-nav-link.is-active,.sims-nav-link.active { color: #ffffff !important; background: linear-gradient(100deg,rgba(65,105,225,.35),rgba(8,169,195,.18)) !important; box-shadow: inset 3px 0 #5e8bff !important; }
.sims-header { color: var(--sims-text) !important; background: var(--sims-surface) !important; border-bottom-color: var(--sims-border) !important; }
.sims-header-search,.sims-header-icon,.sims-user-dropdown,.sims-command { color: var(--sims-text) !important; background: var(--sims-surface) !important; border-color: var(--sims-border) !important; }
.sims-header-user-info strong,.sims-breadcrumb strong { color: var(--sims-text) !important; }
.sims-content,.sims-app.sims-module-workspace .sims-content { color: var(--sims-text) !important; background: radial-gradient(ellipse at 50% -20%,rgba(65,105,225,.08),transparent 45%),var(--sims-bg) !important; }
.sims-content :is([class*="-card"],[class*="-panel"],[class*="-table"],[class*="-section"],[class*="-modal"],.card,.panel,.paper) { color: var(--sims-text) !important; background: var(--sims-surface) !important; border-color: var(--sims-border) !important; border-radius: 14px !important; box-shadow: 0 10px 30px rgba(20,42,72,.08) !important; }
.sims-content :is(h1,h2,h3,h4,h5) { color: #243a5a !important; font-family: 'DM Sans',Inter,ui-sans-serif,system-ui,sans-serif !important; letter-spacing: -.025em; }
.sims-content :is(p,label,th,td,dt,dd,legend,caption) { color: var(--sims-text) !important; }
.sims-content :is(small,[class*="muted"],[class*="subtitle"],[class*="caption"],[class*="description"]) { color: var(--sims-text-muted) !important; }
.sims-content :is(input,select,textarea) { color: var(--sims-text) !important; background: var(--sims-surface) !important; border-color: var(--sims-border) !important; }
.sims-content :is(input,select,textarea):focus { border-color: var(--sims-primary) !important; box-shadow: 0 0 0 3px color-mix(in srgb,var(--sims-primary) 16%,transparent) !important; }
.sims-content :is(thead,th) { color: #29446e !important; background: #edf3fc !important; border-color: var(--sims-border) !important; }
.sims-content :is(td,tr,tbody) { border-color: var(--sims-border) !important; }
.sims-content tbody tr:hover { background: #f1f6fd !important; }
.sims-content a { color: var(--sims-primary-dark) !important; }
.sims-content :is(button[class*="primary"],button[class*="submit"],button[class*="save"],button[class*="action"]) { color: #ffffff !important; border-color: var(--sims-primary) !important; background: linear-gradient(135deg,var(--sims-primary),var(--sims-accent)) !important; }
.sims-module-metric,.sims-app.sims-module-workspace .sims-module-metric,.sims-app.sims-module-workspace .stat-card,.sims-app.sims-module-workspace .freshman-stat-card { color: #ffffff !important; border: 1px solid rgba(255,255,255,.28) !important; border-radius: 14px !important; background: linear-gradient(135deg,#4264d8,#347fbd) !important; }
.sims-app.sims-module-workspace .module-metric-blue { background: linear-gradient(135deg,#087eaa,#12a6bc) !important; }
.sims-app.sims-module-workspace .module-metric-amber { background: linear-gradient(135deg,#c77c14,#e19a25) !important; }
.sims-app.sims-module-workspace .module-metric-rose { background: linear-gradient(135deg,#bd4d65,#d56678) !important; }
.sims-app.sims-module-workspace .stat-card.green,.sims-app.sims-module-workspace .freshman-stat-card.approved { background: linear-gradient(135deg,#138568,#22a47c) !important; }
.sims-app.sims-module-workspace .stat-card.red,.sims-app.sims-module-workspace .freshman-stat-card.rejected { background: linear-gradient(135deg,#c44858,#db6170) !important; }
:root[data-theme="dark"] .sims-content :is(h1,h2,h3,h4,h5) { color: #dce8fb !important; }
:root[data-theme="dark"] .sims-content :is(thead,th) { color: #dce8fb !important; background: #1b2c46 !important; }
:root[data-theme="dark"] .sims-content tbody tr:hover { background: #192943 !important; }
:root[data-theme="dark"] .sims-content :is([class*="-card"],[class*="-panel"],[class*="-table"],[class*="-section"],[class*="-modal"],.card,.panel,.paper) { box-shadow: 0 10px 30px rgba(0,0,0,.2) !important; }
.sims-sidebar { position: fixed !important; top: 0 !important; bottom: 0 !important; left: 0 !important; }

/* Distinguished late-registration entry; scoped so other sidebar links stay unchanged. */
.sims-nav-row-penalty { margin: 5px 0 7px; }
.sims-nav-link-penalty {
  min-height: 44px;
  padding: 0 10px;
  gap: 9px;
  border-radius: 12px;
  border: 1px solid rgba(237,181,89,.2) !important;
  background: linear-gradient(105deg,rgba(171,119,42,.13),rgba(22,48,78,.2)) !important;
  color: #f2dfbd !important;
  font-size: 11px;
  font-weight: 650;
  letter-spacing: -.01em;
  box-shadow: inset 0 1px rgba(255,255,255,.035) !important;
}
.sims-nav-link-penalty:hover {
  border-color: rgba(245,198,117,.42) !important;
  background: linear-gradient(105deg,rgba(183,128,43,.24),rgba(31,63,99,.32)) !important;
  color: #fff !important;
}
.sims-nav-link-penalty .sims-nav-icon {
  width: 32px;
  min-width: 32px;
  height: 32px;
  border-radius: 10px;
  border: 1px solid rgba(246,193,98,.18);
  background: rgba(239,177,72,.1);
  color: #f3c36f;
}
.sims-nav-icon-penalty svg { width: 16px; height: 16px; }
.sims-nav-link-penalty .sims-nav-label { flex: 1; }
.sims-nav-badge-penalty {
  padding: 3px 6px;
  border: 1px solid rgba(246,193,98,.22);
  border-radius: 999px;
  background: rgba(239,177,72,.1);
  color: #edc879;
  font-size: 8px;
  font-weight: 800;
  letter-spacing: .07em;
  line-height: 1.2;
  text-transform: uppercase;
}
.sims-nav-link-penalty.active {
  border-color: rgba(249,204,127,.43) !important;
  background: linear-gradient(105deg,rgba(171,119,42,.3),rgba(39,76,117,.42)) !important;
  box-shadow: inset 3px 0 #edbc63, 0 7px 17px rgba(4,12,25,.16) !important;
}
.sims-nav-link-penalty.active::before { display: none; }
.sims-nav-link-penalty.active .sims-nav-icon {
  border-color: rgba(255,220,155,.24);
  background: rgba(248,197,103,.16);
  color: #ffda96;
}
.sims-nav-link-penalty.active .sims-nav-badge-penalty {
  border-color: rgba(255,220,155,.24);
  background: rgba(248,197,103,.14);
  color: #ffe0a4;
}
.sims-nav-link-penalty:focus-visible {
  outline: 2px solid #f2c66f !important;
  outline-offset: 2px;
}
.sims-sidebar.is-collapsed .sims-nav-row-penalty { margin-right: 1px; margin-left: 1px; }
.sims-sidebar.is-collapsed .sims-nav-link-penalty { min-height: 44px; justify-content: center; padding: 0; }

/* Professional academic-calendar entry for Admin, Registrar, and Department Head navigation. */
.sims-nav-row-academic-terms { margin: 5px 0 7px; }
.sims-nav-link-academic-terms {
  min-height: 44px;
  padding: 0 10px;
  gap: 9px;
  border: 1px solid rgba(115,178,255,.2) !important;
  border-radius: 12px;
  background: linear-gradient(105deg,rgba(51,111,184,.2),rgba(26,54,91,.24)) !important;
  color: #d8eaff !important;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: -.01em;
  box-shadow: inset 0 1px rgba(255,255,255,.045) !important;
}
.sims-nav-link-academic-terms:hover {
  border-color: rgba(133,194,255,.48) !important;
  background: linear-gradient(105deg,rgba(63,133,213,.3),rgba(34,72,116,.38)) !important;
  color: #fff !important;
  transform: translateX(2px);
}
.sims-nav-link-academic-terms .sims-nav-icon {
  width: 32px;
  min-width: 32px;
  height: 32px;
  border: 1px solid rgba(131,195,255,.24);
  border-radius: 10px;
  background: rgba(74,151,229,.16);
  color: #9ed3ff;
  box-shadow: 0 4px 12px rgba(4,20,42,.16);
}
.sims-nav-link-academic-terms .sims-nav-label { flex: 1; }
.sims-nav-badge-academic-terms {
  padding: 3px 6px;
  border: 1px solid rgba(143,207,255,.28);
  border-radius: 999px;
  background: rgba(90,169,239,.14);
  color: #a9d9ff;
  font-size: 8px;
  font-weight: 850;
  letter-spacing: .07em;
  line-height: 1.2;
  text-transform: uppercase;
}
.sims-nav-link-academic-terms.active {
  border-color: rgba(151,213,255,.55) !important;
  background: linear-gradient(105deg,rgba(60,132,218,.38),rgba(41,87,139,.5)) !important;
  box-shadow: inset 3px 0 #82c9ff, 0 8px 19px rgba(4,18,38,.22) !important;
}
.sims-nav-link-academic-terms.active::before { display: none; }
.sims-nav-link-academic-terms.active .sims-nav-icon {
  border-color: rgba(183,224,255,.42);
  background: rgba(104,187,255,.22);
  color: #d0eeff;
}
.sims-nav-link-academic-terms.active .sims-nav-badge-academic-terms {
  border-color: rgba(185,226,255,.4);
  background: rgba(117,193,255,.2);
  color: #d1efff;
}
.sims-nav-link-academic-terms:focus-visible {
  outline: 2px solid #8bcfff !important;
  outline-offset: 2px;
}
.sims-sidebar.is-collapsed .sims-nav-row-academic-terms { margin-right: 1px; margin-left: 1px; }
.sims-sidebar.is-collapsed .sims-nav-link-academic-terms { min-height: 44px; justify-content: center; padding: 0; }

/* Shared landing page entry: make the first destination obvious for every role. */
.sims-nav-row-dashboard { margin: 4px 0 8px; }
.sims-nav-link-dashboard {
  min-height: 46px;
  padding: 0 10px;
  gap: 9px;
  border: 1px solid rgba(99,226,188,.25) !important;
  border-radius: 13px;
  background: linear-gradient(105deg,rgba(18,133,113,.26),rgba(20,63,72,.3)) !important;
  color: #d9fff4 !important;
  font-size: 11px;
  font-weight: 750;
  letter-spacing: -.01em;
  box-shadow: inset 0 1px rgba(255,255,255,.05), 0 5px 14px rgba(5,27,31,.12) !important;
}
.sims-nav-link-dashboard:hover {
  border-color: rgba(121,244,210,.55) !important;
  background: linear-gradient(105deg,rgba(22,160,135,.38),rgba(25,82,90,.44)) !important;
  color: #fff !important;
  transform: translateX(2px);
}
.sims-nav-link-dashboard .sims-nav-icon {
  width: 33px;
  min-width: 33px;
  height: 33px;
  border: 1px solid rgba(124,244,214,.3);
  border-radius: 10px;
  background: rgba(53,202,170,.17);
  color: #a8ffe6;
  box-shadow: 0 4px 12px rgba(2,35,37,.18);
}
.sims-nav-link-dashboard .sims-nav-label { flex: 1; }
.sims-nav-badge-dashboard {
  padding: 3px 6px;
  border: 1px solid rgba(143,248,220,.32);
  border-radius: 999px;
  background: rgba(65,214,177,.15);
  color: #b4ffe9;
  font-size: 8px;
  font-weight: 850;
  letter-spacing: .07em;
  line-height: 1.2;
  text-transform: uppercase;
}
.sims-nav-link-dashboard.active {
  border-color: rgba(143,250,220,.62) !important;
  background: linear-gradient(105deg,rgba(20,160,135,.44),rgba(30,93,99,.55)) !important;
  box-shadow: inset 3px 0 #7ff2ce, 0 9px 21px rgba(3,27,30,.24) !important;
}
.sims-nav-link-dashboard.active::before { display: none; }
.sims-nav-link-dashboard.active .sims-nav-icon {
  border-color: rgba(180,255,235,.45);
  background: rgba(77,231,191,.24);
  color: #d5fff3;
}
.sims-nav-link-dashboard.active .sims-nav-badge-dashboard {
  border-color: rgba(189,255,237,.42);
  background: rgba(95,235,197,.22);
  color: #d7fff3;
}
.sims-nav-link-dashboard:focus-visible {
  outline: 2px solid #8df5d5 !important;
  outline-offset: 2px;
}
.sims-sidebar.is-collapsed .sims-nav-row-dashboard { margin-right: 1px; margin-left: 1px; }
.sims-sidebar.is-collapsed .sims-nav-link-dashboard { min-height: 46px; justify-content: center; padding: 0; }

/* Student navigation uses a quieter, aligned dashboard entry.  The shared
   landing-page treatment is intentionally stronger for staff workspaces, but
   its green capsule and separate badge feel disconnected from the student's
   otherwise compact navigation. */
.sims-app[data-role="student"] .sims-nav-row-dashboard {
  margin: 2px 0 10px;
}
.sims-app[data-role="student"] .sims-nav-link-dashboard {
  min-height: 42px;
  padding: 0 9px;
  gap: 10px;
  border: 1px solid rgba(112, 157, 225, .2) !important;
  border-radius: 9px;
  background: rgba(68, 111, 176, .13) !important;
  color: #d7e6fb !important;
  font-size: 11px;
  font-weight: 700;
  box-shadow: none !important;
  transform: none;
}
.sims-app[data-role="student"] .sims-nav-link-dashboard:hover {
  border-color: rgba(132, 181, 255, .4) !important;
  background: rgba(72, 125, 205, .23) !important;
  color: #fff !important;
  transform: none;
}
.sims-app[data-role="student"] .sims-nav-link-dashboard .sims-nav-icon {
  width: 29px;
  min-width: 29px;
  height: 29px;
  border: 0;
  border-radius: 8px;
  background: rgba(91, 145, 223, .16);
  color: #b8d7ff;
  box-shadow: none;
}
.sims-app[data-role="student"] .sims-nav-link-dashboard.active {
  border-color: rgba(132, 181, 255, .48) !important;
  background: linear-gradient(90deg, rgba(54, 111, 200, .42), rgba(42, 83, 145, .3)) !important;
  box-shadow: inset 3px 0 #8fc2ff, 0 5px 13px rgba(4, 18, 38, .13) !important;
}
.sims-app[data-role="student"] .sims-nav-link-dashboard.active .sims-nav-icon {
  background: rgba(139, 194, 255, .22);
  color: #e0f0ff;
}
.sims-app[data-role="student"] .sims-nav-badge-dashboard {
  padding: 3px 6px;
  border: 1px solid rgba(150, 201, 255, .28);
  border-radius: 999px;
  background: rgba(101, 163, 235, .13);
  color: #b9d9ff;
}
.sims-app[data-role="student"] .sims-nav-link-dashboard.active .sims-nav-badge-dashboard {
  border-color: rgba(182, 220, 255, .38);
  background: rgba(135, 193, 255, .2);
  color: #e2f2ff;
}
.sims-app[data-role="student"] .sims-nav-link-dashboard:focus-visible {
  outline: 2px solid #9bcaff !important;
  outline-offset: 2px;
}
.sims-sidebar.is-collapsed .sims-nav-row-dashboard {
  margin-right: 1px;
  margin-left: 1px;
}
.sims-sidebar.is-collapsed .sims-nav-link-dashboard {
  min-height: 42px;
}

/* =========================================================
   STUDENT SIDEBAR — ORGANIZED VISUAL SYSTEM
   One geometry for every item; no special dashboard capsule.
========================================================= */

.sims-sidebar-student {
  background:
    radial-gradient(circle at 12% 0%, rgba(67, 126, 206, .2), transparent 32%),
    linear-gradient(180deg, #132b4b 0%, #0d2039 52%, #091629 100%) !important;
}

/* 1. Brand and search */
.sims-sidebar-student .sims-brand {
  border-bottom-color: rgba(190, 215, 244, .14) !important;
}

.sims-sidebar-student .sims-sidebar-search {
  min-height: 42px !important;
  margin: 16px 12px 4px !important;
  border: 1px solid rgba(177, 207, 242, .16) !important;
  border-radius: 10px !important;
  background: rgba(255, 255, 255, .055) !important;
  color: #b9cce5 !important;
}

.sims-sidebar-student .sims-sidebar-search:hover {
  border-color: rgba(135, 183, 247, .38) !important;
  background: rgba(112, 161, 231, .14) !important;
  color: #fff !important;
}

/* 2. Navigation sections */
.sims-sidebar-student .sims-navigation {
  padding: 16px 12px 18px !important;
}

.sims-sidebar-student .sims-nav-group,
.sims-sidebar-student .sims-navigation > .sims-nav-group:first-child {
  margin: 0 0 18px !important;
  padding: 0 !important;
  border: 0 !important;
  border-radius: 0 !important;
  background: transparent !important;
}

.sims-sidebar-student .sims-nav-group:last-child {
  margin-bottom: 0 !important;
}

.sims-sidebar-student .sims-nav-group-title {
  margin: 0 10px 7px !important;
  padding: 0 !important;
  color: #8fa9c9 !important;
  font-size: 9px !important;
  font-weight: 800 !important;
  letter-spacing: .14em !important;
  line-height: 24px !important;
  text-transform: uppercase !important;
}

/* 3. Navigation rows and links */
.sims-sidebar-student .sims-nav-row,
.sims-sidebar-student .sims-nav-row-dashboard {
  min-width: 0 !important;
  margin: 0 !important;
}

.sims-sidebar-student .sims-nav-link,
.sims-sidebar-student .sims-nav-link-dashboard {
  min-height: 42px !important;
  margin: 3px 0 !important;
  padding: 0 10px !important;
  gap: 11px !important;
  border: 1px solid transparent !important;
  border-radius: 10px !important;
  background: transparent !important;
  box-shadow: none !important;
  color: #c7d6e9 !important;
  font-size: 11px !important;
  font-weight: 550 !important;
  transform: none !important;
  transition: background .18s ease, border-color .18s ease, color .18s ease, box-shadow .18s ease !important;
}

.sims-sidebar-student .sims-nav-link:hover,
.sims-sidebar-student .sims-nav-link-dashboard:hover {
  border-color: rgba(139, 183, 243, .18) !important;
  background: rgba(119, 163, 230, .12) !important;
  color: #fff !important;
}

.sims-sidebar-student .sims-nav-link.active,
.sims-sidebar-student .sims-nav-link-dashboard.active {
  border-color: rgba(133, 179, 247, .25) !important;
  background: linear-gradient(100deg, rgba(73, 111, 211, .42), rgba(19, 157, 178, .2)) !important;
  box-shadow: inset 3px 0 #80b0ff, 0 6px 16px rgba(3, 14, 32, .14) !important;
  color: #fff !important;
  font-weight: 700 !important;
}

.sims-sidebar-student .sims-nav-link.active::before,
.sims-sidebar-student .sims-nav-link-dashboard.active::before {
  display: none !important;
}

/* 4. Aligned icon tiles */
.sims-sidebar-student .sims-nav-icon,
.sims-sidebar-student .sims-nav-link-dashboard .sims-nav-icon {
  width: 30px !important;
  min-width: 30px !important;
  height: 30px !important;
  border: 1px solid rgba(193, 219, 249, .08) !important;
  border-radius: 8px !important;
  background: rgba(255, 255, 255, .055) !important;
  color: #c1d6f0 !important;
  box-shadow: none !important;
}

.sims-sidebar-student .sims-nav-link.active .sims-nav-icon,
.sims-sidebar-student .sims-nav-link-dashboard.active .sims-nav-icon {
  border-color: rgba(218, 237, 255, .15) !important;
  background: rgba(255, 255, 255, .15) !important;
  color: #fff !important;
}

.sims-sidebar-student .sims-nav-badge-dashboard {
  display: none !important;
}

/* 5. Collapsed mode keeps the same icon rhythm */
.sims-sidebar.is-collapsed .sims-sidebar-student .sims-navigation {
  padding-right: 10px !important;
  padding-left: 10px !important;
}

.sims-sidebar.is-collapsed .sims-sidebar-student .sims-nav-group-title {
  display: none !important;
}

.sims-sidebar.is-collapsed .sims-sidebar-student .sims-nav-link,
.sims-sidebar.is-collapsed .sims-sidebar-student .sims-nav-link-dashboard {
  min-height: 42px !important;
  justify-content: center !important;
  padding: 0 !important;
}

.sims-sidebar-student .sims-nav-link:focus-visible,
.sims-sidebar-student .sims-nav-link-dashboard:focus-visible {
  outline: 2px solid #8ec5ff !important;
  outline-offset: 2px !important;
}

/* =========================================================
   STUDENT SIDEBAR — COMPACT PAGE FIT
   Keep all student modules reachable before the profile footer.
========================================================= */

.sims-sidebar-student .sims-brand {
  height: 72px !important;
  min-height: 72px !important;
  padding: 0 12px !important;
}

.sims-sidebar-student .sims-brand-logo {
  width: 38px !important;
  min-width: 38px !important;
  height: 38px !important;
  border-radius: 10px !important;
}

.sims-sidebar-student .sims-brand-info strong {
  font-size: 14px !important;
}

.sims-sidebar-student .sims-brand-info span {
  max-width: 142px !important;
  font-size: 8px !important;
}

.sims-sidebar-student .sims-collapse-button {
  width: 28px !important;
  height: 28px !important;
  border-radius: 8px !important;
}

.sims-sidebar-student .sims-sidebar-search {
  height: 38px !important;
  min-height: 38px !important;
  margin: 10px 12px 4px !important;
}

.sims-sidebar-student .sims-navigation {
  padding: 9px 12px 12px !important;
}

.sims-sidebar-student .sims-nav-group,
.sims-sidebar-student .sims-navigation > .sims-nav-group:first-child {
  margin-bottom: 10px !important;
}

.sims-sidebar-student .sims-nav-group-title {
  margin: 0 9px 3px !important;
  line-height: 19px !important;
}

.sims-sidebar-student .sims-nav-link,
.sims-sidebar-student .sims-nav-link-dashboard {
  min-height: 36px !important;
  margin: 1px 0 !important;
  padding: 0 8px !important;
  gap: 9px !important;
  border-radius: 8px !important;
  font-size: 10px !important;
}

.sims-sidebar-student .sims-nav-icon,
.sims-sidebar-student .sims-nav-link-dashboard .sims-nav-icon {
  width: 26px !important;
  min-width: 26px !important;
  height: 26px !important;
  border-radius: 7px !important;
  font-size: 12px !important;
}

.sims-sidebar-student .sims-sidebar-footer {
  padding: 9px 10px 10px !important;
}

.sims-sidebar-student .sims-sidebar-footer::before {
  margin: 0 3px 6px !important;
  font-size: 8px !important;
}

.sims-sidebar-student .sims-sidebar-user {
  min-height: 58px !important;
  gap: 8px !important;
  padding: 8px !important;
  border-radius: 11px !important;
}

.sims-sidebar-student .sims-avatar {
  width: 34px !important;
  min-width: 34px !important;
  height: 34px !important;
  border-width: 1px !important;
  box-shadow: 0 0 0 2px rgba(117, 170, 238, .15) !important;
  font-size: 10px !important;
}

.sims-sidebar-student .sims-sidebar-user-info strong {
  font-size: 10px !important;
}

.sims-sidebar-student .sims-sidebar-user-info span {
  min-height: 18px !important;
  margin-top: 4px !important;
  padding: 1px 6px !important;
  font-size: 8px !important;
}

.sims-sidebar-student .sims-sidebar-logout {
  min-height: 32px !important;
  margin-top: 6px !important;
  border-radius: 8px !important;
  font-size: 10px !important;
}
`;


/* =========================================================
   INJECT CSS
========================================================= */

if (
  typeof document !==
    "undefined" &&
  !document.getElementById(
    "sims-main-layout-css"
  )
) {
  const style =
    document.createElement(
      "style"
    );

  style.id =
    "sims-main-layout-css";

  style.textContent =
    styles;

  document.head.appendChild(
    style
  );
}


export default MainLayout;
