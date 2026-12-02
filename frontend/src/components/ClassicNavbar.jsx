import { useState } from "react";
import { Link } from "react-router-dom";
import { Scan, Menu, X } from "lucide-react";
import "./labelcheck-navbars.css";

const PUBLIC_LINKS = [
  { label: "Features", href: "/#features" },
  { label: "How it works", href: "/#how-it-works" },
  { label: "Live Demo", href: "/#demo" },
  { label: "About", href: "/#about" },
];

export const ClassicNavbar = () => {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="lc-classic-nav">
      <div className="lc-classic-inner">
        {/* Brand Logo */}
        <Link to="/" className="lc-brand-link" onClick={() => setMobileOpen(false)}>
          <span className="lc-brand-mark" aria-hidden="true">
            <Scan className="w-5 h-5 stroke-[2.2]" />
          </span>
          <span className="lc-brand-text">
            LabelCheck <span className="lc-brand-accent">AI</span>
          </span>
        </Link>

        {/* Centered Navigation Links */}
        <nav className="lc-classic-links" aria-label="Primary navigation">
          {PUBLIC_LINKS.map((item) => (
            <a key={item.href} href={item.href} className="lc-classic-link">
              {item.label}
            </a>
          ))}
        </nav>

        {/* Auth Actions */}
        <div className="lc-classic-actions">
          <Link to="/login" className="lc-classic-login">
            Log in
          </Link>
          <Link to="/register" className="lc-classic-cta">
            Get Started
          </Link>
        </div>

        {/* Mobile Menu Toggle */}
        <button
          type="button"
          className="lc-classic-mobile-btn"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={mobileOpen}
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Mobile Menu Drawer */}
      {mobileOpen && (
        <div className="lc-classic-mobile-panel">
          <nav aria-label="Mobile primary navigation" className="flex flex-col gap-1">
            {PUBLIC_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="lc-classic-link py-2 px-2"
              >
                {item.label}
              </a>
            ))}
          </nav>
          <div className="pt-3 mt-2 border-t border-[#E3EAE6] flex items-center gap-2">
            <Link
              to="/login"
              onClick={() => setMobileOpen(false)}
              className="lc-classic-login flex-1 text-center border border-[#E3EAE6]"
            >
              Log in
            </Link>
            <Link
              to="/register"
              onClick={() => setMobileOpen(false)}
              className="lc-classic-cta flex-1 text-center"
            >
              Get Started
            </Link>
          </div>
        </div>
      )}
    </header>
  );
};

export default ClassicNavbar;
