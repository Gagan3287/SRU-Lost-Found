import { useState } from "react";
import { NavLink, Link } from "react-router-dom";

export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = () => setMenuOpen(false);

  return (
    <nav className="navbar">
      <div className="container navbar-inner">
        <Link to="/" className="navbar-logo" onClick={closeMenu}>
          <div className="logo-circle">sru</div>
          <span className="navbar-brand">SRU <span>Lost&amp;Found</span></span>
        </Link>

        <div className="navbar-nav">
          <NavLink to="/lost"  className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}>Lost Items</NavLink>
          <NavLink to="/found" className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}>Found Items</NavLink>
          <Link to="/report" className="btn-nav-cta">+ Report Item</Link>
          <button
            type="button"
            className="mobile-menu-btn"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((o) => !o)}
          >
            {menuOpen ? "✕" : "☰"}
          </button>
        </div>
      </div>

      {menuOpen && (
        <div className="mobile-nav-drawer">
          <NavLink to="/lost"  className={({ isActive }) => `mobile-nav-link ${isActive ? "active" : ""}`} onClick={closeMenu}>🔴 Lost Items</NavLink>
          <NavLink to="/found" className={({ isActive }) => `mobile-nav-link ${isActive ? "active" : ""}`} onClick={closeMenu}>🟢 Found Items</NavLink>
          <Link to="/report" className="mobile-nav-link" onClick={closeMenu}>📝 Report an Item</Link>
        </div>
      )}
    </nav>
  );
}
