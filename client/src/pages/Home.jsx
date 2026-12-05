import { useEffect, useMemo, useRef, useState } from "react";
import {
  GMAIL_EMAIL_MESSAGE,
  isValidGmailEmail,
} from "../utils/emailValidation";

import {
  useLocation,
  useNavigate,
} from "react-router-dom";

import "./Home.css";

/* =========================================================
   CONSTANTS
========================================================= */

const NAV_ITEMS = [
  { id: "home", label: "Home" },
  { id: "features", label: "Features" },
  { id: "academic", label: "Academic" },
  { id: "modules", label: "Modules" },
  { id: "roles", label: "Roles" },
];

const CATEGORIES = [
  "All",
  "Students",
  "Academic",
  "Registration",
  "Grades",
  "Reports",
  "Administration",
];

const SOCIAL_LINKS = [
  { label: "University website", platform: "website", href: "https://mkau.edu.et/" },
  { label: "Facebook", platform: "facebook", href: "https://www.facebook.com/Mekdela.Amba.University/" },
  { label: "X", platform: "x", href: "https://twitter.com/mekdela_amba" },
  { label: "LinkedIn", platform: "linkedin", href: "https://linkedin.com/company/mekdela-amba-university-mau" },
  { label: "YouTube", platform: "youtube", href: "https://www.youtube.com/channel/UCqWmoX39VBK8Augf6tZiEA" },
  { label: "Telegram", platform: "telegram", href: "https://t.me/+yNhdHU3_pAY0OTM0" },
  { label: "Email", platform: "email", href: "mailto:mauinfo@mkau.edu.et", external: false },
];

function SocialIcon({ platform }) {
  const iconProps = {
    className: "footer-social-icon",
    viewBox: "0 0 24 24",
    "aria-hidden": "true",
    focusable: "false",
  };

  switch (platform) {
    case "website":
      return (
        <svg {...iconProps} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="9" />
          <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
        </svg>
      );
    case "facebook":
      return (
        <svg {...iconProps}>
          <path fill="currentColor" d="M13.6 21v-8h2.7l.4-3.1h-3.1V8c0-.9.3-1.5 1.6-1.5h1.7V3.7c-.3 0-1.4-.1-2.6-.1-2.6 0-4.3 1.6-4.3 4.5v1.8H7.2V13H10v8h3.6Z" />
        </svg>
      );
    case "x":
      return (
        <svg {...iconProps} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <path d="m5 4 14 16M19 4 5 20" />
        </svg>
      );
    case "linkedin":
      return (
        <svg {...iconProps} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 9v10M6 5.5v.1M10.5 19v-5.2a3.2 3.2 0 0 1 6.4 0V19M10.5 10v9" />
        </svg>
      );
    case "youtube":
      return (
        <svg {...iconProps}>
          <rect x="3" y="5.5" width="18" height="13" rx="4" fill="currentColor" />
          <path d="m10 9 5 3-5 3V9Z" fill="#142b43" />
        </svg>
      );
    case "telegram":
      return (
        <svg {...iconProps}>
          <path fill="currentColor" d="m21.2 4.1-3.1 15.1c-.2 1.1-.9 1.4-1.8.9l-5-3.7-2.4 2.3c-.3.3-.5.5-1 .5l.4-5.1 9.3-8.4c.4-.4-.1-.6-.6-.2L5.5 12.7.6 11.2c-1.1-.3-1.1-1.1.2-1.6L19.9 2c.9-.3 1.6.2 1.3 2.1Z" />
        </svg>
      );
    case "email":
      return (
        <svg {...iconProps} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="5" width="18" height="14" rx="2" />
          <path d="m4 7 8 6 8-6" />
        </svg>
      );
    default:
      return null;
  }
}

const FEATURES = [
  {
    icon: "🎓",
    title: "Student Management",
    category: "Students",
    description:
      "Manage student profiles, personal information, enrollment status and academic records through a centralized system.",
    stat: "01",
  },
  {
    icon: "🏛️",
    title: "Academic Structure",
    category: "Academic",
    description:
      "Organize colleges, departments, programs, curricula and courses in a connected hierarchy.",
    stat: "02",
  },
  {
    icon: "📝",
    title: "Registration",
    category: "Registration",
    description:
      "Manage course registration and enrollment while maintaining organized academic records.",
    stat: "03",
  },
  {
    icon: "📊",
    title: "Grade Management",
    category: "Grades",
    description:
      "Record, review and manage academic grades while supporting controlled grade governance.",
    stat: "04",
  },
  {
    icon: "📄",
    title: "Transcripts & Reports",
    category: "Reports",
    description:
      "Provide academic transcripts and structured reports for students and authorized university personnel.",
    stat: "05",
  },
  {
    icon: "🎯",
    title: "Graduation Management",
    category: "Academic",
    description:
      "Track academic requirements, graduation eligibility and graduation application progress.",
    stat: "06",
  },
  {
    icon: "👥",
    title: "User Management",
    category: "Administration",
    description:
      "Manage university users, roles, permissions and secure access to academic services.",
    stat: "07",
  },
  {
    icon: "🔐",
    title: "Secure Access",
    category: "Administration",
    description:
      "Protect academic information using role-based access and controlled authorization.",
    stat: "08",
  },
];

const MODULES = [
  {
    icon: "👨‍🎓",
    title: "Students",
    description: "Profiles and academic records",
    category: "Students",
    link: "/students",
  },
  {
    icon: "📚",
    title: "Courses",
    description: "Courses and prerequisites",
    category: "Academic",
    link: "/courses",
  },
  {
    icon: "📝",
    title: "Registration",
    description: "Course enrollment",
    category: "Registration",
    link: "/registration",
  },
  {
    icon: "📊",
    title: "Grades",
    description: "Academic results",
    category: "Grades",
    link: "/grades",
  },
  {
    icon: "📄",
    title: "Transcripts",
    description: "Academic documents",
    category: "Reports",
    link: "/transcripts",
  },
  {
    icon: "🎓",
    title: "Graduation",
    description: "Eligibility and applications",
    category: "Academic",
    link: "/graduation",
  },
  {
    icon: "📈",
    title: "Reports",
    description: "Academic reporting",
    category: "Reports",
    link: "/reports",
  },
  {
    icon: "👥",
    title: "User Management",
    description: "Accounts and permissions",
    category: "Administration",
    link: "/users",
  },
];

const ACADEMIC_LEVELS = [
  {
    number: "01",
    title: "College",
    description:
      "Organizes the major academic college structure.",
  },
  {
    number: "02",
    title: "Department",
    description:
      "Groups academic activities by department.",
  },
  {
    number: "03",
    title: "Program",
    description:
      "Defines the academic degree program.",
  },
  {
    number: "04",
    title: "Curriculum",
    description:
      "Defines program courses and graduation requirements.",
  },
  {
    number: "05",
    title: "Course",
    description:
      "Represents individual academic subjects.",
  },
  {
  },
];

const ROLES = [
  {
    icon: "👑",
    title: "Administrator",
    description:
      "System configuration, user management and overall system administration.",
  },
  {
    icon: "🏢",
    title: "Registrar",
    description:
      "Student records, registration, academic administration and reporting.",
  },
  {
    icon: "👔",
    title: "Department Head",
    description:
      "Department-level academic management, governance and approvals.",
  },
  {
    icon: "👨‍🏫",
    title: "Lecturer",
    description:
      "Assigned courses, academic activities and grade submission.",
  },
  {
    icon: "🎓",
    title: "Student",
    description:
      "Registration, grades, transcripts and graduation information.",
  },
  {
    icon: "🛠️",
    title: "College",
    description:
      "College-scoped department leadership and academic administration.",
  },
];

const STATISTICS = [
  {
    value: "06",
    title: "System Roles",
    description: "Controlled user access",
    icon: "👥",
  },
  {
    value: "08+",
    title: "Core Modules",
    description: "Connected academic services",
    icon: "🧩",
  },
  {
    value: "06",
    title: "Academic Levels",
    description: "Structured academic hierarchy",
    icon: "🏛️",
  },
  {
    value: "100%",
    title: "Digital Workflow",
    description: "Centralized information",
    icon: "⚡",
  },
];

const HERO_CAMPUS_IMAGES = [
  { src: "/school-student.jpg", alt: "Graduation celebration at Mekdela Amba University" },
  { src: "/mekdela-graduation-group.jpg", alt: "Mekdela Amba University graduates celebrating together" },
  { src: "/mekdela-campus-residence.jpg", alt: "Academic residence buildings at Mekdela Amba University" },
  { src: "/mekdela-campus-panorama.jpg", alt: "Mekdela Amba University campus grounds" },
];

/* =========================================================
   ANIMATED STAT
========================================================= */

function AnimatedStat({ value }) {
  const ref = useRef(null);

  const [display, setDisplay] = useState("0");

  useEffect(() => {
    const node = ref.current;

    if (!node) return undefined;

    const digits = value.replace(/\D/g, "");
    const target = Number.parseInt(digits, 10) || 0;
    const suffix = value.replace(/[0-9]/g, "");

    let frame = 0;
    let hasStarted = false;

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries[0]?.isIntersecting || hasStarted) {
          return;
        }

        hasStarted = true;
        observer.disconnect();

        const duration = 1400;
        const start = performance.now();

        const animate = (now) => {
          const progress = Math.min(
            (now - start) / duration,
            1
          );

          const eased =
            1 - Math.pow(1 - progress, 3);

          const current = Math.round(
            eased * target
          );

          setDisplay(
            String(current) + suffix
          );

          if (progress < 1) {
            frame = requestAnimationFrame(animate);
          }
        };

        frame = requestAnimationFrame(animate);
      },
      {
        threshold: 0.35,
      }
    );

    observer.observe(node);

    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [value]);

  return (
    <strong
      ref={ref}
      className="stat-value"
    >
      {display}
    </strong>
  );
}

/* =========================================================
   SECTION EYEBROW
========================================================= */

function SectionEyebrow({ children, number }) {
  return (
    <div className="section-eyebrow">
      {number && (
        <span className="section-eyebrow-number">
          {number}
        </span>
      )}

      <span>{children}</span>
    </div>
  );
}

/* =========================================================
   HOME
========================================================= */

function Home() {
  const navigate = useNavigate();
  const location = useLocation();

  const [activeCategory, setActiveCategory] =
    useState("All");

  const [searchTerm, setSearchTerm] =
    useState("");

  const [menuOpen, setMenuOpen] =
    useState(false);
  const menuToggleRef = useRef(null);
  const menuPanelRef = useRef(null);
  const menuCloseRef = useRef(null);
  const menuWasOpenRef = useRef(false);

  const [scrolled, setScrolled] =
    useState(false);

  const [progress, setProgress] =
    useState(0);

  const [showTop, setShowTop] =
    useState(false);

  const [activeSection, setActiveSection] =
    useState("home");

  const [email, setEmail] =
    useState("");

  const [subscribed, setSubscribed] =
    useState(false);

  const [heroImageIndex, setHeroImageIndex] = useState(0);

  useEffect(() => {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (reduceMotion.matches) return undefined;

    const timer = window.setInterval(() => {
      setHeroImageIndex((index) => (index + 1) % HERO_CAMPUS_IMAGES.length);
    }, 4300);

    return () => window.clearInterval(timer);
  }, []);

  /* =======================================================
     SMART FILTER
  ======================================================= */

  const filteredFeatures = useMemo(() => {
    const term = searchTerm
      .trim()
      .toLowerCase();

    return FEATURES.filter((feature) => {
      const categoryMatch =
        activeCategory === "All" ||
        feature.category === activeCategory;

      const searchMatch =
        !term ||
        feature.title
          .toLowerCase()
          .includes(term) ||
        feature.description
          .toLowerCase()
          .includes(term) ||
        feature.category
          .toLowerCase()
          .includes(term);

      return categoryMatch && searchMatch;
    });
  }, [activeCategory, searchTerm]);

  /* =======================================================
     NAVIGATION
  ======================================================= */

  const go = (path) => {
    setMenuOpen(false);
    navigate(path);
  };

  const scrollToSection = (id) => {
    setMenuOpen(false);

    const item = NAV_ITEMS.find(
      (navItem) => navItem.id === id
    );

    if (!item) return;

    const path = id === "home" ? "/" : `/${id}`;

    if (location.pathname === path) {
      document.getElementById(id)?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
      return;
    }

    navigate(path);
  };

  const openFeatureSearch = () => {
    scrollToSection("features");
    window.setTimeout(() => {
      document
        .querySelector(".smart-search input")
        ?.focus({ preventScroll: true });
    }, 450);
  };

  const scrollToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  useEffect(() => {
    const routeItem = NAV_ITEMS.find((item) =>
      item.id === "home"
        ? location.pathname === "/"
        : location.pathname === `/${item.id}`
    );

    if (!routeItem) return undefined;

    setActiveSection(routeItem.id);
    const frame = window.requestAnimationFrame(() => {
      if (routeItem.id === "home") {
        window.scrollTo({ top: 0, behavior: "auto" });
      } else {
        document
          .getElementById(routeItem.id)
          ?.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });

    return () => window.cancelAnimationFrame(frame);
  }, [location.pathname]);

  /* =======================================================
     SCROLL TRACKING
  ======================================================= */

  useEffect(() => {
    const handleScroll = () => {
      const scrollY = window.scrollY;

      const documentHeight =
        document.documentElement
          .scrollHeight -
        window.innerHeight;

      const percentage =
        documentHeight > 0
          ? (scrollY / documentHeight) * 100
          : 0;

      setScrolled(scrollY > 20);
      setShowTop(scrollY > 600);
      setProgress(
        Math.min(percentage, 100)
      );
    };

    handleScroll();

    window.addEventListener(
      "scroll",
      handleScroll,
      { passive: true }
    );

    return () => {
      window.removeEventListener(
        "scroll",
        handleScroll
      );
    };
  }, []);

  /* =======================================================
     SCROLL SPY
  ======================================================= */

  useEffect(() => {
    const sections = NAV_ITEMS
      .map((item) =>
        document.getElementById(item.id)
      )
      .filter(Boolean);

    if (!sections.length) {
      return undefined;
    }

    const observer =
      new IntersectionObserver(
        (entries) => {
          const visibleSections =
            entries
              .filter(
                (entry) =>
                  entry.isIntersecting
              )
              .sort(
                (a, b) =>
                  b.intersectionRatio -
                  a.intersectionRatio
              );

          if (visibleSections.length) {
            setActiveSection(
              visibleSections[0].target.id
            );
          }
        },
        {
          rootMargin:
            "-35% 0px -55% 0px",
          threshold: [
            0,
            0.15,
            0.35,
            0.6,
            1,
          ],
        }
      );

    sections.forEach((section) => {
      observer.observe(section);
    });

    return () => observer.disconnect();
  }, []);

  /* =======================================================
     REVEAL ON SCROLL
  ======================================================= */

  useEffect(() => {
    const nodes =
      document.querySelectorAll(
        "[data-reveal]"
      );

    if (!nodes.length) {
      return undefined;
    }

    const observer =
      new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) {
              return;
            }

            entry.target.classList.add(
              "is-revealed"
            );

            observer.unobserve(
              entry.target
            );
          });
        },
        {
          threshold: 0.08,
          rootMargin:
            "0px 0px -60px 0px",
        }
      );

    nodes.forEach((node) =>
      observer.observe(node)
    );

    return () =>
      observer.disconnect();
  }, [filteredFeatures]);

  /* =======================================================
     MOBILE BODY LOCK
  ======================================================= */

  useEffect(() => {
    document.body.style.overflow =
      menuOpen ? "hidden" : "";

    return () => {
      document.body.style.overflow =
        "";
    };
  }, [menuOpen]);

  useEffect(() => {
    if (menuOpen) {
      menuCloseRef.current?.focus();
    } else if (menuWasOpenRef.current) {
      menuToggleRef.current?.focus();
    }
    menuWasOpenRef.current = menuOpen;
  }, [menuOpen]);

  /* =======================================================
     ESCAPE KEY
  ======================================================= */

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
      }
    };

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
     NEWSLETTER
  ======================================================= */

  const handleSubscribe = (event) => {
    event.preventDefault();

    if (!email.trim()) return;

    if (!isValidGmailEmail(email)) {
      window.alert(GMAIL_EMAIL_MESSAGE);
      return;
    }

    setSubscribed(true);
    setEmail("");
  };

  /* =======================================================
     RENDER
  ======================================================= */

  return (
    <div className={`sims-home${scrolled ? " has-scrolled" : ""}`}>

      {/* =================================================
          SCROLL PROGRESS
      ================================================= */}

      <div
        className="sims-scroll-progress"
        style={{
          width: `${progress}%`,
        }}
      />

      {/* =================================================
          HEADER
      ================================================= */}

      <header
        className={`sims-navbar${
          scrolled ? " is-scrolled" : ""
        }`}
      >
        <div className="sims-announcement-bar">
          <div className="sims-container announcement-inner">
            <span>
              <i />
              ONE CONNECTED UNIVERSITY PLATFORM · MEKDELA AMBA UNIVERSITY
            </span>
            <button type="button" onClick={() => go("/login")}>
              Access SIMS <b aria-hidden="true">→</b>
            </button>
          </div>
        </div>

        <div className="sims-container sims-navbar-inner">

          <button
            type="button"
            className="sims-brand"
            onClick={() => scrollToSection("home")}
            aria-label="Go to homepage"
          >
            <span className="sims-brand-logo">
              <span>S</span>
            </span>

            <span className="sims-brand-info">
              <strong>SIMS</strong>

              <small>
                Student Information
                Management System
              </small>
            </span>
          </button>

          <div className="sims-header-actions">
            <button
              type="button"
              className="sims-header-search"
              onClick={openFeatureSearch}
            >
              <span aria-hidden="true">⌕</span>
              <span>Search SIMS</span>
              <kbd>/</kbd>
            </button>

            <button
              type="button"
              className="sims-login-button"
              onClick={() => go("/login")}
            >
              Sign in <span className="btn-arrow">→</span>
            </button>
          </div>

          <button
            type="button"
            className={`sims-menu-toggle${
              menuOpen ? " is-open" : ""
            }`}
            ref={menuToggleRef}
            onClick={() =>
              setMenuOpen(
                (open) => !open
              )
            }
            aria-label="Toggle navigation"
            aria-controls="sims-mobile-navigation"
            aria-expanded={menuOpen}
          >
            <span />
            <span />
            <span />
          </button>
        </div>

        <div className="sims-category-strip">
          <div className="sims-container sims-category-inner">
            <span className="category-strip-label">EXPLORE SIMS</span>
            <nav className="sims-nav" aria-label="Primary navigation">
              {NAV_ITEMS.map((item) => (
                <button
                  type="button"
                  key={item.id}
                  className={activeSection === item.id ? "is-active" : ""}
                  aria-current={activeSection === item.id ? "page" : undefined}
                  onClick={() => scrollToSection(item.id)}
                >
                  {item.label}
                </button>
              ))}
            </nav>
            <span className="category-strip-note">Student · Academic · University</span>
          </div>
        </div>
      </header>

      <div className="sims-persistent-campus" aria-hidden="true">
        {HERO_CAMPUS_IMAGES.map((image, index) => (
          <img
            key={`pinned-${image.src}`}
            src={image.src}
            alt=""
            className={`sims-persistent-campus-image${index === heroImageIndex ? " is-active" : index === (heroImageIndex + HERO_CAMPUS_IMAGES.length - 1) % HERO_CAMPUS_IMAGES.length ? " is-before" : ""}${image.src === "/mekdela-graduation-group.jpg" ? " is-low-resolution" : ""}`}
          />
        ))}
        <span>Mekdela Amba University</span>
      </div>

      {/* =================================================
          MOBILE OVERLAY
      ================================================= */}

      <div
        className={`sims-overlay${
          menuOpen ? " is-open" : ""
        }`}
        onClick={() =>
          setMenuOpen(false)
        }
        aria-hidden="true"
      />

      {/* =================================================
          MOBILE PANEL
      ================================================= */}

      <aside
        id="sims-mobile-navigation"
        ref={menuPanelRef}
        className={`sims-mobile-panel${
          menuOpen ? " is-open" : ""
        }`}
        role="dialog"
        aria-modal={menuOpen ? "true" : undefined}
        aria-label="Mobile navigation"
        aria-hidden={!menuOpen}
        inert={!menuOpen}
        onKeyDown={(event) => {
          if (event.key !== "Tab") return;
          const focusable = menuPanelRef.current?.querySelectorAll(
            'button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'
          );
          if (!focusable?.length) return;
          const first = focusable[0];
          const last = focusable[focusable.length - 1];
          if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last.focus();
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
          }
        }}
      >
        <div className="mobile-panel-head">

          <div>
            <span className="mobile-panel-kicker">
              SIMS
            </span>

            <strong className="mobile-panel-title">
              Navigation
            </strong>
          </div>

          <button
            type="button"
            className="mobile-panel-close"
            ref={menuCloseRef}
            onClick={() =>
              setMenuOpen(false)
            }
            aria-label="Close navigation"
          >
            ×
          </button>
        </div>

        <nav className="mobile-panel-nav">
          {NAV_ITEMS.map((item, index) => (
            <button
              type="button"
              key={item.id}
              className={
                activeSection === item.id
                  ? "is-active"
                  : ""
              }
              onClick={() =>
                scrollToSection(
                  item.id
                )
              }
            >
              <span className="mobile-nav-number">
                0{index + 1}
              </span>

              <span>
                {item.label}
              </span>

              <i>→</i>
            </button>
          ))}
        </nav>

        <button
          type="button"
          className="mobile-panel-login"
          onClick={() =>
            go("/login")
          }
        >
          <span>Login to SIMS</span>
          <span>→</span>
        </button>

        <div className="mobile-panel-foot">
          <strong>
            Mekdela Amba University
          </strong>

          <span>
            Digital Academic Platform
          </span>
        </div>
      </aside>

      {/* =================================================
          MAIN
      ================================================= */}

      <main>

        {/* =================================================
            HERO
        ================================================= */}

        <section
          id="home"
          className="sims-hero"
        >
          <div className="sims-hero-cover" aria-hidden="true">
            {HERO_CAMPUS_IMAGES.map((image, index) => (
              <img
                key={image.src}
                src={image.src}
                alt=""
                className={`sims-hero-cover-image${index === heroImageIndex ? " is-active" : index === (heroImageIndex + HERO_CAMPUS_IMAGES.length - 1) % HERO_CAMPUS_IMAGES.length ? " is-before" : ""}${image.src === "/mekdela-graduation-group.jpg" ? " is-low-resolution" : ""}`}
                loading={index === 0 ? "eager" : "lazy"}
                fetchPriority={index === 0 ? "high" : "auto"}
              />
            ))}
          </div>
          <div className="sims-hero-cover-shade" aria-hidden="true" />
          <div className="hero-grid-lines" />

          <div className="hero-orb orb-one" />
          <div className="hero-orb orb-two" />
          <div className="hero-orb orb-three" />

          <div className="sims-container sims-hero-grid">

            <div className="sims-hero-content">

              <div
                className="sims-pill"
                data-reveal
              >
                <span className="sims-pill-dot" />

                <span>
                  MEKDELA AMBA UNIVERSITY
                </span>
              </div>

              <h1
                data-reveal
                style={{
                  transitionDelay:
                    "70ms",
                }}
              >
                Student Information
                <span>
                  Management System.
                </span>
              </h1>

              <p
                className="sims-hero-description"
                data-reveal
                style={{
                  transitionDelay:
                    "140ms",
                }}
              >
                Student records, academic programs, course registration, grades and graduation services — together in one secure platform for Mekdela Amba University.
              </p>

            </div>

            {/* HERO VISUAL */}

            <div
              className="sims-hero-visual"
              data-reveal
              style={{
                transitionDelay:
                  "160ms",
              }}
            >
              <div className="visual-glow" />

              <div className="sims-image-frame">

                <img
                  src="/school-student.jpg"
                  alt="Graduates and university officials at Mekdela Amba University"
                  className="sims-campus-image"
                  onError={(event) => {
                    event.currentTarget.style.display =
                      "none";

                    const fallback =
                      event.currentTarget
                        .nextElementSibling;

                    if (fallback) {
                      fallback.style.display =
                        "flex";
                    }
                  }}
                />

                <div className="sims-campus-fallback">
                  <div className="fallback-cloud cloud-one" />
                  <div className="fallback-cloud cloud-two" />
                  <div className="fallback-sun" />
                  <div className="fallback-ground" />

                  <div className="fallback-campus">
                    <div className="fallback-main-roof" />

                    <div className="fallback-building-body">
                      <div className="fallback-top-window" />

                      <div className="fallback-windows">
                        {Array.from({
                          length: 15,
                        }).map((_, index) => (
                          <span
                            key={index}
                          />
                        ))}
                      </div>

                      <div className="fallback-entrance" />
                    </div>
                  </div>
                </div>

                <div className="sims-image-overlay" />

                <div className="sims-campus-caption">

                  <div className="caption-symbol">
                    🎓
                  </div>

                  <div>
                    <strong>
                      Mekdela Amba University
                    </strong>

                    <span>
                      Graduation • Academic Excellence
                    </span>
                  </div>
                </div>
              </div>

              <div className="hero-ring ring-one" />
              <div className="hero-ring ring-two" />
            </div>
          </div>
        </section>

        <section className="home-proof-strip" aria-label="SIMS platform benefits">
          <div className="sims-container home-proof-grid">
            <div className="home-proof-intro">
              <span className="home-proof-kicker">BUILT FOR ACADEMIC EXCELLENCE</span>
              <strong>One connected platform for the whole university.</strong>
            </div>

            <div className="home-proof-item">
              <span className="home-proof-icon">✓</span>
              <div>
                <strong>Trusted workflows</strong>
                <span>Clear processes from admission to graduation</span>
              </div>
            </div>

            <div className="home-proof-item">
              <span className="home-proof-icon">⌁</span>
              <div>
                <strong>Connected data</strong>
                <span>Academic information stays organized and current</span>
              </div>
            </div>

            <div className="home-proof-item">
              <span className="home-proof-icon">◈</span>
              <div>
                <strong>Role-aware access</strong>
                <span>Every user sees the tools they need</span>
              </div>
            </div>
          </div>
        </section>

        {/* =================================================
            STATISTICS
        ================================================= */}

        <section className="sims-overview">
          <div className="sims-container">

            <div className="overview-grid">

              {STATISTICS.map(
                (stat, index) => (
                  <article
                    className="overview-card"
                    key={stat.title}
                    data-reveal
                    style={{
                      transitionDelay:
                        `${index * 70}ms`,
                    }}
                  >
                    <div className="stat-icon">
                      {stat.icon}
                    </div>

                    <div className="stat-body">
                      <AnimatedStat
                        value={stat.value}
                      />

                      <span>
                        {stat.title}
                      </span>

                      <small>
                        {stat.description}
                      </small>
                    </div>
                  </article>
                )
              )}

            </div>
          </div>
        </section>

        {/* =================================================
            INTRODUCTION
        ================================================= */}

        <section className="sims-introduction">
          <div className="sims-container">

            <div className="intro-grid">

              <div
                className="intro-label"
                data-reveal
              >
                <span className="section-number">
                  01
                </span>

                <span>
                  ABOUT SIMS
                </span>
              </div>

              <div
                className="intro-content"
                data-reveal
              >
                <h2>
                  A centralized academic
                  <span>
                    {" "}
                    information environment.
                  </span>
                </h2>

                <p>
                  SIMS provides a structured
                  environment for managing
                  important university academic
                  processes. It brings student
                  records, academic structures,
                  registration, grades,
                  transcripts, reports and
                  graduation workflows together
                  into one system.
                </p>

                <div className="intro-line" />
              </div>
            </div>
          </div>
        </section>

        {/* =================================================
            FEATURES
        ================================================= */}

        <section
          id="features"
          className="sims-section features-section"
        >
          <div className="sims-container">

            <div
              className="section-heading"
              data-reveal
            >
              <SectionEyebrow number="02">
                CORE CAPABILITIES
              </SectionEyebrow>

              <h2>
                Everything connected in
                <span>
                  {" "}
                  one academic platform.
                </span>
              </h2>

              <p>
                Explore SIMS capabilities by
                academic category.
              </p>
            </div>

            <div
              className="smart-filter-bar"
              data-reveal
            >
              <div className="smart-search">
                <span>⌕</span>

                <input
                  type="text"
                  placeholder="Search features..."
                  value={searchTerm}
                  onChange={(event) =>
                    setSearchTerm(
                      event.target.value
                    )
                  }
                  aria-label="Search features"
                />

                {searchTerm && (
                  <button
                    type="button"
                    className="search-clear"
                    onClick={() =>
                      setSearchTerm("")
                    }
                    aria-label="Clear search"
                  >
                    ×
                  </button>
                )}
              </div>

              <div className="category-buttons">
                {CATEGORIES.map(
                  (category) => (
                    <button
                      type="button"
                      key={category}
                      className={
                        activeCategory ===
                        category
                          ? "active"
                          : ""
                      }
                      onClick={() =>
                        setActiveCategory(
                          category
                        )
                      }
                    >
                      {category}
                    </button>
                  )
                )}
              </div>
            </div>

            <div className="features-grid">

              {filteredFeatures.map(
                (feature, index) => (
                  <article
                    key={feature.title}
                    className="feature-card"
                    data-reveal
                    style={{
                      transitionDelay:
                        `${(index % 3) * 70}ms`,
                    }}
                  >
                    <div className="feature-card-top">

                      <div className="feature-icon">
                        {feature.icon}
                      </div>

                      <span className="feature-index">
                        {feature.stat}
                      </span>
                    </div>

                    <div className="smart-card-category">
                      {feature.category}
                    </div>

                    <h3>
                      {feature.title}
                    </h3>

                    <p>
                      {feature.description}
                    </p>

                    <button
                      type="button"
                      className="card-action"
                      onClick={() =>
                        go("/login")
                      }
                    >
                      <span>
                        Explore
                      </span>

                      <span>→</span>
                    </button>

                    <div className="feature-bottom-line">
                      <span />
                    </div>
                  </article>
                )
              )}
            </div>

            {filteredFeatures.length ===
              0 && (
              <div className="empty-feature-state">
                <div className="empty-icon">
                  ⌕
                </div>

                <h3>
                  No matching features
                </h3>

                <p>
                  Try another search term
                  or select a different
                  category.
                </p>

                <button
                  type="button"
                  onClick={() => {
                    setSearchTerm("");
                    setActiveCategory(
                      "All"
                    );
                  }}
                >
                  Clear Filters
                </button>
              </div>
            )}
          </div>
        </section>

        {/* =================================================
            ACADEMIC STRUCTURE
        ================================================= */}

        <section
          id="academic"
          className="sims-section academic-section"
        >
          <div className="sims-container">

            <div className="academic-layout">

              <div
                className="academic-copy"
                data-reveal
              >
                <SectionEyebrow number="03">
                  ACADEMIC ARCHITECTURE
                </SectionEyebrow>

                <h2>
                  Your academic structure,
                  <span>
                    {" "}
                    logically connected.
                  </span>
                </h2>

                <p>
                  SIMS represents academic
                  information through a connected
                  structure that keeps programs,
                  curricula, courses and course
                  sections organized.
                </p>

                <div className="academic-path">
                  <span>College</span>
                  <i>→</i>
                  <span>Department</span>
                  <i>→</i>
                  <span>Program</span>
                  <i>→</i>
                  <span>Curriculum</span>
                  <i>→</i>
                  <span>Course</span>
                </div>

                <button
                  type="button"
                  className="dark-button"
                  onClick={() =>
                    go("/login")
                  }
                >
                  <span>
                    Access Academic Services
                  </span>

                  <span className="btn-arrow">
                    →
                  </span>
                </button>
              </div>

              <div className="academic-structure">

                {ACADEMIC_LEVELS.map(
                  (level, index) => (
                    <div
                      className="academic-item"
                      key={level.title}
                      data-reveal
                      style={{
                        transitionDelay:
                          `${index * 60}ms`,
                      }}
                    >
                      <div className="academic-number">
                        {level.number}
                      </div>

                      <div className="academic-item-content">
                        <span>
                          LEVEL {index + 1}
                        </span>

                        <strong>
                          {level.title}
                        </strong>

                        <p>
                          {level.description}
                        </p>
                      </div>

                      {index <
                        ACADEMIC_LEVELS.length -
                          1 && (
                        <div className="academic-line" />
                      )}
                    </div>
                  )
                )}
              </div>
            </div>
          </div>
        </section>

        {/* =================================================
            MODULES
        ================================================= */}

        <section
          id="modules"
          className="sims-section modules-section"
        >
          <div className="sims-container">

            <div
              className="section-heading section-heading-left"
              data-reveal
            >
              <SectionEyebrow number="04">
                SYSTEM MODULES
              </SectionEyebrow>

              <h2>
                One system for the
                <span>
                  {" "}
                  complete academic workflow.
                </span>
              </h2>

              <p>
                Access the major services
                required for student and
                academic information management.
              </p>
            </div>

            <div className="modules-grid">

              {MODULES.map(
                (module, index) => (
                  <article
                    key={module.title}
                    className="module-card"
                    data-reveal
                    style={{
                      transitionDelay:
                        `${(index % 4) * 60}ms`,
                    }}
                    onClick={() =>
                      go("/login")
                    }
                    role="button"
                    tabIndex={0}
                    onKeyDown={(event) => {
                      if (
                        event.key ===
                          "Enter" ||
                        event.key === " "
                      ) {
                        event.preventDefault();
                        go("/login");
                      }
                    }}
                  >
                    <div className="module-number">
                      {String(
                        index + 1
                      ).padStart(2, "0")}
                    </div>

                    <div className="module-icon">
                      {module.icon}
                    </div>

                    <div className="module-information">

                      <div className="module-category">
                        {module.category}
                      </div>

                      <h3>
                        {module.title}
                      </h3>

                      <p>
                        {module.description}
                      </p>
                    </div>

                    <span className="module-arrow">
                      →
                    </span>
                  </article>
                )
              )}
            </div>
          </div>
        </section>

        {/* =================================================
            ROLES
        ================================================= */}

        <section
          id="roles"
          className="sims-section roles-section"
        >
          <div className="sims-container">

            <div className="roles-layout">

              <div
                className="roles-content"
                data-reveal
              >
                <SectionEyebrow number="05">
                  ROLE-BASED ACCESS
                </SectionEyebrow>

                <h2>
                  Different responsibilities.
                  <span>
                    {" "}
                    One secure system.
                  </span>
                </h2>

                <p>
                  SIMS provides access
                  according to user roles,
                  helping separate academic
                  responsibilities across
                  the university.
                </p>

                <div className="security-box">

                  <div className="security-icon">
                    🔐
                  </div>

                  <div>
                    <strong>
                      Secure authorization
                    </strong>

                    <span>
                      Access is controlled
                      according to the user's
                      assigned role and
                      permissions.
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  className="dark-button"
                  onClick={() =>
                    go("/login")
                  }
                >
                  <span>
                    Secure Login
                  </span>

                  <span className="btn-arrow">
                    →
                  </span>
                </button>
              </div>

              <div className="roles-grid">

                {ROLES.map(
                  (role, index) => (
                    <article
                      className="role-card"
                      key={role.title}
                      data-reveal
                      style={{
                        transitionDelay:
                          `${(index % 2) * 70}ms`,
                      }}
                    >
                      <div className="role-icon">
                        {role.icon}
                      </div>

                      <div className="role-details">
                        <h3>
                          {role.title}
                        </h3>

                        <p>
                          {role.description}
                        </p>
                      </div>

                      <span className="role-arrow">
                        →
                      </span>
                    </article>
                  )
                )}
              </div>
            </div>
          </div>
        </section>

        {/* =================================================
            FINAL CTA
        ================================================= */}

        <section className="sims-final-cta">
          <div className="sims-container">

            <div
              className="final-cta-card"
              data-reveal
            >
              <div className="cta-light" />

              <div className="final-cta-content">

                <SectionEyebrow>
                  STUDENT INFORMATION
                  MANAGEMENT SYSTEM
                </SectionEyebrow>

                <h2>
                  Your academic information,
                  <span>
                    {" "}
                    organized.
                  </span>
                </h2>

                <p>
                  Enter SIMS to access the
                  academic services available
                  for your role.
                </p>

                <div className="cta-actions">

                  <button
                    type="button"
                    className="cta-login-button"
                    onClick={() =>
                      go("/login")
                    }
                  >
                    <span>
                      Login to SIMS
                    </span>

                    <span className="btn-arrow">
                      →
                    </span>
                  </button>

                  <button
                    type="button"
                    className="cta-secondary-button"
                    onClick={() =>
                      scrollToSection(
                        "features"
                      )
                    }
                  >
                    Explore System
                  </button>
                </div>
              </div>

              <div className="cta-decoration">
                <div className="cta-ring ring-a" />
                <div className="cta-ring ring-b" />
                <div className="cta-ring ring-c" />

                <div className="cta-symbol">
                  S
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* =================================================
          FOOTER
      ================================================= */}

      <footer className="sims-footer">

        <div className="footer-glow" />

        <div className="sims-container">

          <div className="footer-top">

            <div
              className="footer-brand"
              data-reveal
            >
              <div className="footer-logo">
                S
              </div>

              <div className="footer-brand-text">
                <strong>
                  Student Information
                  Management System
                </strong>

                <span>
                  Mekdela Amba University
                </span>

                <small>
                  Digital Academic Information
                  Platform
                </small>
              </div>
            </div>

            <form
              className="footer-newsletter"
              onSubmit={
                handleSubscribe
              }
              data-reveal
            >
              <label htmlFor="sims-newsletter">
                Stay updated with academic
                announcements
              </label>

              <div className="newsletter-field">

                <input
                  id="sims-newsletter"
                  type="email"
                  pattern="[A-Za-z0-9._%+-]+@gmail\.com"
                  placeholder="Enter your Gmail address"
                  value={email}
                  onChange={(event) =>
                    setEmail(
                      event.target.value
                    )
                  }
                  required
                />

                <button type="submit">
                  {subscribed
                    ? "Subscribed ✓"
                    : "Subscribe"}
                </button>
              </div>

              {subscribed && (
                <small className="newsletter-success">
                  Thank you — you will
                  receive SIMS updates.
                </small>
              )}
            </form>
          </div>

          <div className="footer-middle">

            <div
              className="footer-column"
              data-reveal
            >
              <h4>
                Navigation
              </h4>

              {NAV_ITEMS.slice(0, 3).map(
                (item) => (
                  <button
                    type="button"
                    key={item.id}
                    onClick={() =>
                      scrollToSection(
                        item.id
                      )
                    }
                  >
                    {item.label}
                  </button>
                )
              )}
            </div>

            <div
              className="footer-column"
              data-reveal
            >
              <h4>
                System
              </h4>

              <button
                type="button"
                onClick={() =>
                  scrollToSection(
                    "modules"
                  )
                }
              >
                Modules
              </button>

              <button
                type="button"
                onClick={() =>
                  scrollToSection(
                    "roles"
                  )
                }
              >
                Roles
              </button>

              <button
                type="button"
                onClick={() =>
                  go("/login")
                }
              >
                Login
              </button>
            </div>

            <div
              className="footer-column"
              data-reveal
            >
              <h4>
                Categories
              </h4>

              {CATEGORIES
                .filter(
                  (category) =>
                    category !== "All"
                )
                .slice(0, 4)
                .map((category) => (
                  <button
                    type="button"
                    key={category}
                    onClick={() => {
                      setActiveCategory(
                        category
                      );

                      scrollToSection(
                        "features"
                      );
                    }}
                  >
                    {category}
                  </button>
                ))}
            </div>

            <div
              className="footer-column footer-contact"
              data-reveal
            >
              <h4>
                Contact
              </h4>

              <span>
                Mekdela, Ethiopia
              </span>

              <span>
                support@sims.edu.et
              </span>

              <span>
                +251 000 000 000
              </span>
            </div>
          </div>

          <div className="footer-bottom">

            <span>
              © {new Date().getFullYear()} SIMS.
              All rights reserved.
            </span>

            <div className="footer-socials">
              {SOCIAL_LINKS.map(({ label, platform, href, external = true }) => (
                <a
                  key={platform}
                  className={`footer-social-link footer-social-link--${platform}`}
                  href={href}
                  aria-label={external ? `Open ${label} in a new tab` : label}
                  title={label}
                  target={external ? "_blank" : undefined}
                  rel={external ? "noopener noreferrer" : undefined}
                >
                  <SocialIcon platform={platform} />
                </a>
              ))}
            </div>

            <span className="footer-tags">
              Student • Academic •
              Administration
            </span>
          </div>
        </div>
      </footer>

      {/* =================================================
          BACK TO TOP
      ================================================= */}

      <button
        type="button"
        className={`sims-back-to-top${
          showTop
            ? " is-visible"
            : ""
        }`}
        onClick={scrollToTop}
        aria-label="Back to top"
      >
        ↑
      </button>
    </div>
  );
}

export default Home;
