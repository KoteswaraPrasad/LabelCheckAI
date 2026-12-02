import { useState, useEffect, useRef } from "react";
import { Link, Outlet, useNavigate, useLocation } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import useAuth from "../../context/useAuth";
import {
  LayoutDashboard,
  Package,
  ClipboardCheck,
  UserCircle,
  LogOut,
  Menu,
  X,
  ShieldCheck,
  ChevronDown,
  Scale,
} from "lucide-react";
import toast from "react-hot-toast";

export const AppLayout = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [hoveredPath, setHoveredPath] = useState(null);
  const [isScrolled, setIsScrolled] = useState(false);
  const userMenuRef = useRef(null);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 8);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    if (!userMenuOpen) return;

    const handleClickOutside = (event) => {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target)) {
        setUserMenuOpen(false);
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setUserMenuOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [userMenuOpen]);

  const handleLogout = () => {
    setUserMenuOpen(false);
    setMobileMenuOpen(false);
    logout();
    toast.success("Logged out successfully");
    navigate("/", { replace: true });
  };

  const navItems = [
    { name: "Dashboard", path: "/dashboard", icon: LayoutDashboard },
    { name: "Products", path: "/products", icon: Package },
    { name: "Assessments", path: "/assessments", icon: ClipboardCheck },
    ...(user?.role === "admin"
      ? [{ name: "Legal Rules", path: "/rules", icon: Scale }]
      : []),
  ];

  const isRouteActive = (path) => location.pathname.startsWith(path);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Sticky Animated Obsidian Top Navbar */}
      <motion.header
        initial={{ y: -14, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.3, ease: "easeOut" }}
        className={`sticky top-0 z-30 backdrop-blur-md text-white transition-all duration-200 ${
          isScrolled
            ? "bg-slate-950/92 border-b border-teal-500/20 shadow-lg shadow-slate-950/15"
            : "bg-slate-950 border-b border-slate-800/80 shadow-xs"
        }`}
      >
        {/* Subtle Top Teal Accent Line */}
        <div className="h-[2px] w-full bg-gradient-to-r from-transparent via-teal-500/70 to-transparent" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="h-16 flex items-center justify-between gap-4 lg:gap-8">
            {/* Left: Animated Brand */}
            <Link
              to="/dashboard"
              className="flex items-center gap-2.5 shrink-0 group"
            >
              <motion.div
                whileHover={{ scale: 1.07, rotate: -4 }}
                whileTap={{ scale: 0.94 }}
                transition={{ type: "spring", stiffness: 450, damping: 22 }}
                className="relative w-9 h-9 rounded-xl bg-gradient-to-tr from-teal-700 to-teal-500 flex items-center justify-center text-white shadow-md shadow-teal-950/50"
              >
                <ShieldCheck className="w-5 h-5 relative z-10" />
                <span className="absolute inset-0 rounded-xl bg-teal-400/20 blur-sm opacity-0 group-hover:opacity-100 transition-opacity" />
              </motion.div>
              <div>
                <span className="font-bold text-base tracking-tight text-white block leading-tight">
                  LabelCheck<span className="text-teal-400">AI</span>
                </span>
                <span className="text-[10px] font-semibold text-slate-400 tracking-wider uppercase block">
                  Compliance Portal
                </span>
              </div>
            </Link>

            {/* Center: Evenly Spread Desktop Navigation */}
            <div className="hidden md:flex flex-1 items-center justify-center px-2 lg:px-6">
              <nav
                aria-label="Main navigation"
                onMouseLeave={() => setHoveredPath(null)}
                className="w-full max-w-2xl flex items-center justify-evenly gap-2 lg:gap-4 p-1.5 rounded-2xl bg-slate-900/75 border border-slate-800/90"
              >
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const active = isRouteActive(item.path);
                  const hovered = hoveredPath === item.path;

                  return (
                    <Link
                      key={item.path}
                      to={item.path}
                      onMouseEnter={() => setHoveredPath(item.path)}
                      className={`relative flex-1 flex items-center justify-center gap-2.5 px-4 py-2 rounded-xl text-[13px] font-semibold whitespace-nowrap transition-colors duration-150 ${
                        active
                          ? "text-white"
                          : "text-slate-300 hover:text-white"
                      }`}
                    >
                      {/* Hover Glide Background */}
                      {hovered && !active && (
                        <motion.span
                          layoutId="navbar-hover-pill"
                          transition={{
                            type: "spring",
                            stiffness: 450,
                            damping: 35,
                          }}
                          className="absolute inset-0 rounded-xl bg-slate-800/80"
                        />
                      )}

                      {/* Active Sliding Gradient Pill */}
                      {active && (
                        <motion.span
                          layoutId="navbar-active-pill"
                          transition={{
                            type: "spring",
                            stiffness: 420,
                            damping: 30,
                          }}
                          className="absolute inset-0 rounded-xl bg-gradient-to-r from-teal-700 to-teal-600 shadow-sm shadow-teal-950/50"
                        />
                      )}

                      <Icon
                        className={`w-4 h-4 shrink-0 relative z-10 transition-transform duration-150 ${
                          hovered || active ? "scale-105" : ""
                        }`}
                      />
                      <span className="relative z-10">{item.name}</span>
                    </Link>
                  );
                })}
              </nav>
            </div>

            {/* Right: Role Pill, Animated Avatar Popover & Mobile Toggle */}
            <div className="flex items-center gap-3 shrink-0">
              <span className="hidden sm:inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-slate-900/90 border border-slate-700/80 text-teal-300">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                {user?.role === "admin" ? "Admin" : "Inspector"}
              </span>

              {/* Avatar Dropdown Trigger */}
              <div className="relative" ref={userMenuRef}>
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => setUserMenuOpen((prev) => !prev)}
                  aria-expanded={userMenuOpen}
                  aria-haspopup="menu"
                  className="flex items-center gap-2 p-1 pr-2.5 rounded-full bg-slate-900/90 hover:bg-slate-800 border border-slate-700/80 transition-colors cursor-pointer focus:outline-none focus:ring-2 focus:ring-teal-500/40"
                >
                  <div className="relative w-7 h-7 rounded-full bg-gradient-to-tr from-teal-700 to-teal-500 text-white flex items-center justify-center font-bold text-xs shadow-inner">
                    {user?.name ? user.name.charAt(0).toUpperCase() : "U"}
                  </div>
                  <span className="text-xs font-semibold text-slate-200 hidden sm:inline max-w-[120px] truncate">
                    {user?.name || "User"}
                  </span>
                  <motion.span
                    animate={{ rotate: userMenuOpen ? 180 : 0 }}
                    transition={{ duration: 0.18 }}
                    className="inline-flex text-slate-400"
                  >
                    <ChevronDown className="w-3.5 h-3.5" />
                  </motion.span>
                </motion.button>

                <AnimatePresence>
                  {userMenuOpen && (
                    <motion.div
                      initial={{ opacity: 0, scale: 0.94, y: -6 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.94, y: -6 }}
                      transition={{
                        type: "spring",
                        stiffness: 460,
                        damping: 28,
                      }}
                      role="menu"
                      aria-label="Account options"
                      className="absolute right-0 top-full mt-2.5 w-52 origin-top-right rounded-xl bg-white border border-slate-200/90 shadow-xl shadow-slate-950/15 py-1.5 z-50 text-slate-900"
                    >
                      <div className="px-3.5 py-2 border-b border-slate-100">
                        <p className="text-xs font-semibold text-slate-900 truncate">
                          {user?.name || "User"}
                        </p>
                        {user?.email && (
                          <p className="text-[11px] text-slate-500 truncate">
                            {user.email}
                          </p>
                        )}
                      </div>

                      <div className="p-1 space-y-0.5">
                        <motion.button
                          whileHover={{ x: 2 }}
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setUserMenuOpen(false);
                            navigate("/profile");
                          }}
                          className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium text-slate-700 hover:bg-teal-50 hover:text-teal-800 transition-colors text-left cursor-pointer"
                        >
                          <UserCircle className="w-4 h-4 text-slate-400" />
                          <span>Profile Settings</span>
                        </motion.button>

                        <motion.button
                          whileHover={{ x: 2 }}
                          type="button"
                          role="menuitem"
                          onClick={handleLogout}
                          className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium text-rose-600 hover:bg-rose-50 transition-colors text-left cursor-pointer"
                        >
                          <LogOut className="w-4 h-4 text-rose-500" />
                          <span>Logout</span>
                        </motion.button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Mobile Hamburger Menu Button */}
              <motion.button
                whileTap={{ scale: 0.9 }}
                type="button"
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                aria-label="Toggle navigation menu"
                aria-expanded={mobileMenuOpen}
                className="md:hidden p-2 rounded-xl text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <AnimatePresence mode="wait" initial={false}>
                  {mobileMenuOpen ? (
                    <motion.span
                      key="close"
                      initial={{ rotate: -90, opacity: 0 }}
                      animate={{ rotate: 0, opacity: 1 }}
                      exit={{ rotate: 90, opacity: 0 }}
                      transition={{ duration: 0.15 }}
                      className="block"
                    >
                      <X className="w-5 h-5" />
                    </motion.span>
                  ) : (
                    <motion.span
                      key="menu"
                      initial={{ rotate: 90, opacity: 0 }}
                      animate={{ rotate: 0, opacity: 1 }}
                      exit={{ rotate: -90, opacity: 0 }}
                      transition={{ duration: 0.15 }}
                      className="block"
                    >
                      <Menu className="w-5 h-5" />
                    </motion.span>
                  )}
                </AnimatePresence>
              </motion.button>
            </div>
          </div>
        </div>

        {/* Animated Mobile Dropdown Navigation */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.22, ease: "easeInOut" }}
              className="md:hidden overflow-hidden border-t border-slate-800 bg-slate-950/98"
            >
              <div className="px-4 py-3 space-y-1">
                {navItems.map((item, idx) => {
                  const Icon = item.icon;
                  const active = isRouteActive(item.path);
                  return (
                    <motion.div
                      key={item.path}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: idx * 0.04, duration: 0.18 }}
                    >
                      <Link
                        to={item.path}
                        onClick={() => setMobileMenuOpen(false)}
                        className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                          active
                            ? "bg-gradient-to-r from-teal-700 to-teal-600 text-white font-semibold"
                            : "text-slate-300 hover:bg-slate-900 hover:text-white"
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span>{item.name}</span>
                      </Link>
                    </motion.div>
                  );
                })}

                <div className="pt-2 mt-2 border-t border-slate-800 space-y-1">
                  <Link
                    to="/profile"
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                      isRouteActive("/profile")
                        ? "bg-gradient-to-r from-teal-700 to-teal-600 text-white font-semibold"
                        : "text-slate-300 hover:bg-slate-900 hover:text-white"
                    }`}
                  >
                    <UserCircle className="w-4 h-4 shrink-0" />
                    <span>Profile Settings</span>
                  </Link>

                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-rose-400 hover:bg-rose-500/10 transition-colors text-left"
                  >
                    <LogOut className="w-4 h-4 shrink-0" />
                    <span>Logout</span>
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.header>

      {/* Main Content Body */}
      <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 sm:py-8 max-w-7xl w-full mx-auto">
        <Outlet />
      </main>
    </div>
  );
};

export default AppLayout;
