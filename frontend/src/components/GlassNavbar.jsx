import { useState, useEffect, useRef } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import useAuth from "../context/useAuth";
import useNotifications from "../context/useNotifications";
import {
  Scan,
  Bell,
  Menu,
  X,
  UserCircle,
  Settings,
  LogOut,
  CheckCheck,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  Info,
  RotateCw,
} from "lucide-react";
import toast from "react-hot-toast";
import "./labelcheck-navbars.css";

export const GlassNavbar = () => {
  const { user, logout } = useAuth();
  const {
    recentNotifications,
    unreadCount,
    isLoadingRecent,
    recentError,
    refreshRecent,
    markAsRead,
    markAllAsRead,
  } = useNotifications();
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
    { label: "Reports", to: "/reports" },
    ...(user?.role === "admin"
      ? [
          { label: "Legal Rules", to: "/rules" },
          { label: "Users", to: "/users" },
          { label: "Audit Logs", to: "/audit-logs" },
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
                setNotifOpen((prev) => {
                  const next = !prev;
                  if (next) refreshRecent();
                  return next;
                });
              }}
              className="lc-icon-btn"
              aria-label={
                unreadCount > 0
                  ? `Notifications (${unreadCount} unread)`
                  : "Notifications"
              }
              aria-expanded={notifOpen}
              aria-haspopup="true"
            >
              <Bell className="w-4 h-4" aria-hidden="true" />
              {unreadCount > 0 && (
                <span
                  aria-hidden="true"
                  className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center border-2 border-white leading-none"
                >
                  {unreadCount > 99 ? "99+" : unreadCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div
                className="lc-popover"
                style={{ width: "340px", padding: "0", overflow: "hidden" }}
                role="region"
                aria-label="Notifications"
              >
                <div className="px-3.5 py-2.5 border-b border-[#E3EAE6] flex items-center justify-between gap-2 bg-[#F4F7F5]/60">
                  <div>
                    <p className="text-xs font-semibold text-[#0F1F1A]">
                      Notifications
                    </p>
                    <p className="text-[11px] text-[#3F524A]">
                      {unreadCount > 0
                        ? `${unreadCount} unread`
                        : "All caught up"}
                    </p>
                  </div>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await markAllAsRead();
                        } catch (err) {
                          toast.error(err.message || "Unable to mark all as read");
                        }
                      }}
                      className="text-[11px] font-semibold text-[#047857] hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />
                      Mark all read
                    </button>
                  )}
                </div>

                <div className="max-h-80 overflow-y-auto divide-y divide-[#E3EAE6]/70">
                  {isLoadingRecent && recentNotifications.length === 0 ? (
                    <div className="py-8 text-center text-xs text-[#3F524A]">
                      Loading notifications...
                    </div>
                  ) : recentError ? (
                    <div className="p-4 text-center space-y-2">
                      <p className="text-xs text-rose-600">{recentError}</p>
                      <button
                        type="button"
                        onClick={refreshRecent}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#047857] hover:underline cursor-pointer"
                      >
                        <RotateCw className="w-3 h-3" />
                        Retry
                      </button>
                    </div>
                  ) : recentNotifications.length === 0 ? (
                    <div className="py-8 px-4 text-center text-xs text-[#3F524A]">
                      No notifications yet.
                    </div>
                  ) : (
                    recentNotifications.map((item) => {
                      const SeverityIcon =
                        item.severity === "success"
                          ? CheckCircle2
                          : item.severity === "warning"
                          ? AlertTriangle
                          : item.severity === "error"
                          ? AlertCircle
                          : Info;
                      const iconColor =
                        item.severity === "success"
                          ? "text-emerald-600"
                          : item.severity === "warning"
                          ? "text-amber-600"
                          : item.severity === "error"
                          ? "text-rose-600"
                          : "text-[#047857]";

                      return (
                        <button
                          key={item._id}
                          type="button"
                          onClick={async () => {
                            if (!item.isRead) {
                              try {
                                await markAsRead(item._id);
                              } catch {
                                // Continue navigation
                              }
                            }
                            setNotifOpen(false);
                            navigate(item.link || "/notifications");
                          }}
                          className={`w-full text-left px-3.5 py-2.5 transition-colors flex items-start gap-2.5 cursor-pointer ${
                            item.isRead
                              ? "bg-white hover:bg-[#F4F7F5]/60"
                              : "bg-emerald-50/50 hover:bg-emerald-50"
                          }`}
                        >
                          <SeverityIcon
                            className={`w-4 h-4 mt-0.5 shrink-0 ${iconColor}`}
                            aria-hidden="true"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span
                                className={`text-xs truncate ${
                                  item.isRead
                                    ? "font-medium text-[#0F1F1A]"
                                    : "font-semibold text-[#0F1F1A]"
                                }`}
                              >
                                {item.title}
                              </span>
                              {!item.isRead && (
                                <span
                                  className="w-2 h-2 rounded-full bg-[#047857] shrink-0"
                                  aria-label="Unread"
                                />
                              )}
                            </div>
                            <p className="text-[11px] text-[#3F524A] line-clamp-2 mt-0.5 leading-snug">
                              {item.message}
                            </p>
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>

                <div className="px-3.5 py-2 border-t border-[#E3EAE6] bg-[#F4F7F5]/60 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => {
                      setNotifOpen(false);
                      navigate("/notifications");
                    }}
                    className="w-full text-center text-xs font-semibold text-[#047857] hover:underline py-0.5 cursor-pointer"
                  >
                    View all notifications
                  </button>
                </div>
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
                navigate("/notifications");
              }}
              className="lc-popover-item justify-between"
            >
              <span className="inline-flex items-center gap-2">
                <Bell className="w-4 h-4 text-[#3F524A]" aria-hidden="true" />
                <span>Notifications</span>
              </span>
              {unreadCount > 0 && (
                <span className="px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-rose-600 text-white">
                  {unreadCount > 99 ? "99+" : unreadCount}
                </span>
              )}
            </button>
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
