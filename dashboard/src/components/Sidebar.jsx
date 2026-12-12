import React, { useEffect, useState } from "react";
import {
  LayoutDashboard,
  Monitor,
  Computer,
  Brain,
  Bell,
  FileText,
  ClipboardList,
  Settings,
  Wifi,
  CheckCircle2,
} from "lucide-react";

const API = "http://127.0.0.1:8000";

function Sidebar({
  activePage,
  setActivePage,
  user,
}) {
  const [activeAlerts, setActiveAlerts] = useState(0);

  /* =========================================================
     USER ROLE
  ========================================================= */

  const role = String(user?.role || "").toLowerCase();

  const isAdmin = role === "admin";
  const isTeacher = role === "teacher";
  const isTechnician = role === "technician";

  /* =========================================================
     USER PROFILE
  ========================================================= */

  const displayName =
    user?.full_name ||
    user?.username ||
    "User";

  const initial =
    displayName.charAt(0).toUpperCase();

  const displayRole =
    role
      ? role.charAt(0).toUpperCase() + role.slice(1)
      : "User";

  const roleDescription =
    isAdmin
      ? "Full Access"
      : isTeacher
      ? "Issue Reporting"
      : isTechnician
      ? "Read Only"
      : "Lab User";

  /* =========================================================
     ADMIN MENU
  ========================================================= */

  const adminMain = [
    {
      name: "Dashboard",
      icon: LayoutDashboard,
    },
    {
      name: "Digital Twin",
      icon: Monitor,
    },
    {
      name: "Computers",
      icon: Computer,
    },
  ];

  const adminIntelligence = [
    {
      name: "AI & Prediction",
      icon: Brain,
    },
    {
      name: "Alerts",
      icon: Bell,
      badge: true,
    },
  ];

const adminManagement = [
  {
    name: "Reports",
    icon: FileText,
  },
  {
    name: "Issue Reports",
    icon: ClipboardList,
  },
  {
    name: "Settings",
    icon: Settings,
  },
];

  /* =========================================================
     TEACHER MENU
     Teacher:
     - Dashboard
     - Computers
     - AI & Prediction
     - Alerts
     - Issue Reports
     - NO Digital Twin
     - NO Reports
     - NO Settings
  ========================================================= */

  const teacherMain = [
    {
      name: "Dashboard",
      icon: LayoutDashboard,
    },
    {
      name: "Computers",
      icon: Computer,
    },
  ];

  const teacherIntelligence = [
    {
      name: "AI & Prediction",
      icon: Brain,
    },
    {
      name: "Alerts",
      icon: Bell,
      badge: true,
    },
  ];

  const teacherManagement = [
    {
      name: "Issue Reports",
      icon: ClipboardList,
    },
  ];

  /* =========================================================
     TECHNICIAN MENU
     Technician:
     - Dashboard
     - Digital Twin
     - Computers
     - AI & Prediction
     - Alerts
     - Reports
     - Issue Reports
     - NO Settings
     - READ ONLY
  ========================================================= */

  const technicianMain = [
    {
      name: "Dashboard",
      icon: LayoutDashboard,
    },
    {
      name: "Digital Twin",
      icon: Monitor,
    },
    {
      name: "Computers",
      icon: Computer,
    },
  ];

  const technicianIntelligence = [
    {
      name: "AI & Prediction",
      icon: Brain,
    },
    {
      name: "Alerts",
      icon: Bell,
      badge: true,
    },
  ];

  const technicianManagement = [
    {
      name: "Reports",
      icon: FileText,
    },
    {
      name: "Issue Reports",
      icon: ClipboardList,
    },
  ];

  /* =========================================================
     SELECT MENU BASED ON ROLE
  ========================================================= */

  let mainItems = [];
  let intelligenceItems = [];
  let managementItems = [];

  if (isAdmin) {
    mainItems = adminMain;
    intelligenceItems = adminIntelligence;
    managementItems = adminManagement;
  } else if (isTeacher) {
    mainItems = teacherMain;
    intelligenceItems = teacherIntelligence;
    managementItems = teacherManagement;
  } else if (isTechnician) {
    mainItems = technicianMain;
    intelligenceItems = technicianIntelligence;
    managementItems = technicianManagement;
  }


  function AtomLogo() {
  return (
    <svg
      className="sl-atom"
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <circle cx="50" cy="50" r="5" fill="currentColor" />

      <g className="sl-orbit-ring sl-orbit-ring-one">
        <ellipse
          cx="50"
          cy="50"
          rx="38"
          ry="15"
          stroke="currentColor"
          strokeWidth="2"
        />
      </g>

      <g className="sl-orbit-ring sl-orbit-ring-two">
        <ellipse
          cx="50"
          cy="50"
          rx="38"
          ry="15"
          transform="rotate(60 50 50)"
          stroke="currentColor"
          strokeWidth="2"
        />
      </g>

      <g className="sl-orbit-ring sl-orbit-ring-three">
        <ellipse
          cx="50"
          cy="50"
          rx="38"
          ry="15"
          transform="rotate(120 50 50)"
          stroke="currentColor"
          strokeWidth="2"
        />
      </g>
    </svg>
  );
}

  /* =========================================================
     LOAD ACTIVE ALERT COUNT
  ========================================================= */

  useEffect(() => {
    let mounted = true;

    const loadAlerts = async () => {
      try {
        const response = await fetch(`${API}/api/alerts`);

        if (!response.ok) {
          return;
        }

        const data = await response.json();

        if (!mounted) {
          return;
        }

        const alerts = Array.isArray(data)
          ? data
          : data?.alerts || [];

        const count = alerts.filter((alert) => {
          const status = String(
            alert?.status || ""
          ).toLowerCase();

          return (
            status !== "resolved" &&
            status !== "closed" &&
            status !== "inactive"
          );
        }).length;

        setActiveAlerts(count);
      } catch (error) {
        console.error(
          "Failed to load alert count:",
          error
        );
      }
    };

    loadAlerts();

    const interval = setInterval(
      loadAlerts,
      5000
    );

    return () => {
      mounted = false;
      clearInterval(interval);
    };
  }, []);

  /* =========================================================
     NAVIGATION HANDLER
  ========================================================= */

  const handleNavigation = (page) => {
    setActivePage(page);
  };

  /* =========================================================
     RENDER MENU ITEM
  ========================================================= */

  const renderMenuItem = (item) => {
    const Icon = item.icon;

    const isActive =
      activePage === item.name;

    return (
      <button
        key={item.name}
        type="button"
        className={`sidebar-nav-item ${
          isActive ? "active" : ""
        }`}
        onClick={() =>
          handleNavigation(item.name)
        }
      >
        <span className="sidebar-nav-icon">
          <Icon size={18} strokeWidth={2} />
        </span>

        <span className="sidebar-nav-label">
          {item.name}
        </span>

        {item.badge && activeAlerts > 0 && (
          <span className="sidebar-alert-badge">
            {activeAlerts > 99
              ? "99+"
              : activeAlerts}
          </span>
        )}
      </button>
    );
  };

  /* =========================================================
     SIDEBAR
  ========================================================= */

  return (
    <aside className="sidebar">

      {/* =====================================================
          BRAND
      ===================================================== */}

      <div className="sidebar-brand">
        <div className="sidebar-brand-icon">
  <AtomLogo />
</div>

        <div className="sidebar-brand-text">
          <strong>SmartLab AI</strong>
          <span>Laboratory Management</span>
        </div>
      </div>

      {/* =====================================================
          NAVIGATION
      ===================================================== */}

      <div className="sidebar-navigation">

        {/* MAIN */}

        {mainItems.length > 0 && (
          <div className="sidebar-section">

            <div className="sidebar-section-title">
              MAIN
            </div>

            <div className="sidebar-nav-list">
              {mainItems.map(renderMenuItem)}
            </div>

          </div>
        )}

        {/* INTELLIGENCE */}

        {intelligenceItems.length > 0 && (
          <div className="sidebar-section">

            <div className="sidebar-section-title">
              INTELLIGENCE
            </div>

            <div className="sidebar-nav-list">
              {intelligenceItems.map(
                renderMenuItem
              )}
            </div>

          </div>
        )}

        {/* MANAGEMENT */}

        {managementItems.length > 0 && (
          <div className="sidebar-section">

            <div className="sidebar-section-title">
              MANAGEMENT
            </div>

            <div className="sidebar-nav-list">
              {managementItems.map(
                renderMenuItem
              )}
            </div>

          </div>
        )}

      </div>

      {/* =====================================================
          BOTTOM AREA
      ===================================================== */}

      <div className="sidebar-bottom">

        {/* CONNECTION */}

        <div className="connection-card">

          <div className="connection-icon">
            <Wifi
              size={15}
              strokeWidth={2}
            />
          </div>

          <div className="connection-content">
            <strong>LOCAL NETWORK</strong>
            <span>Laboratory LAN</span>
          </div>

          <span className="connection-dot" />

        </div>

        {/* PROFILE */}

        <div className="profile">

          <div className="avatar">
            {initial}
          </div>

          <div className="profile-info">

            <strong title={displayName}>
              {displayName}
            </strong>

            <span title={`${displayRole} • ${roleDescription}`}>
              {displayRole}
              {" • "}
              {roleDescription}
            </span>

          </div>

        </div>

      </div>

    </aside>
  );
}

export default Sidebar;