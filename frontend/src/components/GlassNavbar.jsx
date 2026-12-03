import { useState, useEffect, useRef } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import useAuth from "../context/useAuth";
import {
  Scan,
  Bell,
  Menu,
  X,
  UserCircle,
  Settings,
  LogOut,
  ClipboardCheck,
  AlertTriangle,
} from "lucide-react";
import toast from "react-hot-toast";
import "./labelcheck-navbars.css";

export const GlassNavbar = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const userMenuRef = useRef(null);
  const userBtnRef = useRef(null);
  const userMenuItemsRef = useRef([]);
  const notifRef = useRef(null);
  const mobilePanelRef = useRef(null);

  const navItems = [
    { label: "Dashboard", to: "/dashboard" },
    { label: "Products", to: "/products" },
    { label: "Assessments", to: "/assessments" },
    ...(user?.role === "admin"
      ? [
          { label: "Legal Rules", to: "/rules" },
          { label: "Users", to: "/users" },
        ]
      : []),
  ];

  // Outside click and Escape dismissal
  useEffect(() => {
    const handlePointerDown = (e) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target)) {
        setUserMenuOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
      if (
        mobileOpen &&
        mobilePanelRef.current &&
        !mobilePanelRef.current.contains(e.target) &&
        !e.target.closest(".lc-glass-mobile-toggle")
      ) {
        setMobileOpen(false);
      }
    };

    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        if (userMenuOpen) {
          setUserMenuOpen(false);
          userBtnRef.current?.focus();
        }
        setNotifOpen(false);
        setMobileOpen(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [userMenuOpen, mobileOpen]);

  // Move focus into dropdown when opened via keyboard
  useEffect(() => {
    if (userMenuOpen) {
      userMenuItemsRef.current[0]?.focus();
    }
  }, [userMenuOpen]);

  const handleLogout = () => {
    setUserMenuOpen(false);
    setNotifOpen(false);
    setMobileOpen(false);
    logout();
    toast.success("Logged out successfully");
    navigate("/", { replace: true });
  };

  const handleAvatarKeyDown = (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setNotifOpen(false);
      setUserMenuOpen(true);
    }
  };

  const handleMenuItemKeyDown = (e, index) => {
    const items = userMenuItemsRef.current.filter(Boolean);
    if (!items.length) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      items[(index + 1) % items.length]?.focus();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      items[(index - 1 + items.length) % items.length]?.focus();
    } else if (e.key === "Home") {
      e.preventDefault();
      items[0]?.focus();
    } else if (e.key === "End") {
      e.preventDefault();
      items[items.length - 1]?.focus();
    }
  };

  const userInitial = user?.name ? user.name.trim().charAt(0).toUpperCase() : "U";

  return (
    <>
      <header className="lc-glass-nav">
        {/* Left: Brand Logo */}
        <Link
          to="/dashboard"
          className="lc-brand-link"
          onClick={() => setMobileOpen(false)}
        >
          <span className="lc-brand-mark" aria-hidden="true">
            <Scan className="w-[18px] h-[18px] stroke-[2.2]" />
          </span>
          <span className="lc-brand-text">
            LabelCheck <span className="lc-brand-accent">AI</span>
          </span>
        </Link>

        {/* Center: Primary Navigation Links */}
        <nav className="lc-glass-center" aria-label="Authenticated navigation">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `lc-glass-link ${isActive ? "lc-glass-link--active" : ""}`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        {/* Right: Scan CTA, Notifications, Avatar Menu & Mobile Toggle */}
        <div className="lc-glass-right">
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              navigate("/assessments?action=new");
            }}
            className="lc-scan-btn lc-glass-desktop-only"
          >
            <Scan className="w-4 h-4" aria-hidden="true" />
            <span>Scan label</span>
          </button>

          {/* Notifications Popover */}
          <div className="relative lc-glass-desktop-only" ref={notifRef}>
            <button
              type="button"
              onClick={() => {
                setUserMenuOpen(false);
                setNotifOpen((prev) => !prev);
              }}
              className="lc-icon-btn"
              aria-label="Notifications"
              aria-expanded={notifOpen}
              aria-haspopup="true"
            >
              <Bell className="w-4 h-4" aria-hidden="true" />
              <span className="lc-notif-dot" aria-hidden="true" />
            </button>

            {notifOpen && (
              <div
                className="lc-popover"
                style={{ width: "260px" }}
                role="region"
                aria-label="Notifications"
              >
                <div className="lc-popover-header">
                  <p className="text-xs font-semibold text-[#0F1F1A]">
                    Compliance Alerts
                  </p>
                  <p className="text-[11px] text-[#3F524A]">
                    Jump directly to pending verification queues
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setNotifOpen(false);
                    navigate("/assessments?status=extraction_review");
                  }}
                  className="lc-popover-item"
                >
                  <ClipboardCheck className="w-4 h-4 text-[#047857] shrink-0" />
                  <span>Extractions Awaiting Review</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setNotifOpen(false);
                    navigate("/assessments?status=manual_review");
                  }}
                  className="lc-popover-item"
                >
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>Manual Verification Flags</span>
                </button>
              </div>
            )}
          </div>

          {/* Circular User Avatar & Dropdown */}
          <div className="relative lc-glass-desktop-only" ref={userMenuRef}>
            <button
              ref={userBtnRef}
              type="button"
              onClick={() => {
                setNotifOpen(false);
                setUserMenuOpen((prev) => !prev);
              }}
              onKeyDown={handleAvatarKeyDown}
              className="lc-avatar-btn"
              aria-label="Account menu"
              aria-expanded={userMenuOpen}
              aria-haspopup="menu"
            >
              {userInitial}
            </button>

            {userMenuOpen && (
              <div
                role="menu"
                aria-label="User account options"
                className="lc-popover"
              >
                <div className="lc-popover-header">
                  <p className="text-xs font-semibold text-[#0F1F1A] truncate">
                    {user?.name || "User"}
                  </p>
                  {user?.email && (
                    <p className="text-[11px] text-[#3F524A] truncate">
                      {user.email}
                    </p>
                  )}
                </div>

                <button
                  ref={(el) => {
                    userMenuItemsRef.current[0] = el;
                  }}
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setUserMenuOpen(false);
                    navigate("/profile");
                  }}
                  onKeyDown={(e) => handleMenuItemKeyDown(e, 0)}
                  className="lc-popover-item"
                >
                  <UserCircle className="w-4 h-4 text-[#3F524A]" aria-hidden="true" />
                  <span>Profile</span>
                </button>

                <button
                  ref={(el) => {
                    userMenuItemsRef.current[1] = el;
                  }}
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setUserMenuOpen(false);
                    navigate("/profile");
                  }}
                  onKeyDown={(e) => handleMenuItemKeyDown(e, 1)}
                  className="lc-popover-item"
                >
                  <Settings className="w-4 h-4 text-[#3F524A]" aria-hidden="true" />
                  <span>Settings</span>
                </button>

                <button
                  ref={(el) => {
                    userMenuItemsRef.current[2] = el;
                  }}
                  type="button"
                  role="menuitem"
                  onClick={handleLogout}
                  onKeyDown={(e) => handleMenuItemKeyDown(e, 2)}
                  className="lc-popover-item lc-popover-item--danger"
                >
                  <LogOut className="w-4 h-4" aria-hidden="true" />
                  <span>Logout</span>
                </button>
              </div>
            )}
          </div>

          {/* Mobile Hamburger Toggle */}
          <button
            type="button"
            className="lc-glass-mobile-toggle"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? (
              <X className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Menu className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </header>

      {/* Mobile Rounded Panel Below Pill (< 860px) */}
      {mobileOpen && (
        <div
          ref={mobilePanelRef}
          className="lc-glass-mobile-panel"
          role="dialog"
          aria-label="Mobile navigation menu"
        >
          <div className="px-2 pb-2 mb-1 border-b border-[#E3EAE6] flex items-center justify-between">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="lc-avatar-btn shrink-0" style={{ width: "32px", height: "32px", fontSize: "13px" }}>
                {userInitial}
              </span>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#0F1F1A] truncate">
                  {user?.name || "User"}
                </p>
                {user?.email && (
                  <p className="text-[11px] text-[#3F524A] truncate">
                    {user.email}
                  </p>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                navigate("/assessments?action=new");
              }}
              className="lc-scan-btn"
              style={{ height: "34px", padding: "0 12px", fontSize: "12px" }}
            >
              <Scan className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Scan label</span>
            </button>
          </div>

          <nav aria-label="Mobile authenticated navigation" className="flex flex-col gap-1">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `lc-glass-link ${isActive ? "lc-glass-link--active" : ""}`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="pt-2 mt-1 border-t border-[#E3EAE6] flex flex-col gap-0.5">
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                navigate("/profile");
              }}
              className="lc-popover-item"
            >
              <UserCircle className="w-4 h-4 text-[#3F524A]" aria-hidden="true" />
              <span>Profile</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                navigate("/profile");
              }}
              className="lc-popover-item"
            >
              <Settings className="w-4 h-4 text-[#3F524A]" aria-hidden="true" />
              <span>Settings</span>
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="lc-popover-item lc-popover-item--danger"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              <span>Logout</span>
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export default GlassNavbar;
