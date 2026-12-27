import { useEffect, useState } from "react";
import { NavLink, Link } from "react-router-dom";

export default function Navbar({ onOpenAbout }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const closeMenu = () => setMenuOpen(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const handleAboutClick = () => {
    closeMenu();
    if (onOpenAbout) onOpenAbout();
  };

  return (
    <nav className={`navbar ${scrolled ? "navbar-scrolled" : ""}`}>
      <div className="container navbar-inner">
        <Link to="/" className="navbar-logo" onClick={closeMenu}>
          <div className="logo-circle">
            <span>sru</span>
          </div>
          <div className="navbar-brand-group">
            <span className="navbar-brand">SRU <span>Lost &amp; Found</span></span>
            <span className="navbar-subtitle">SR University Campus</span>
          </div>
        </Link>

        <div className="navbar-nav">
          <NavLink to="/lost" className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}>
            <span className="nav-dot dot-lost" aria-hidden="true" />
            Lost Items
          </NavLink>
          <NavLink to="/found" className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}>
            <span className="nav-dot dot-found" aria-hidden="true" />
            Found Items
          </NavLink>
          <NavLink to="/my-posts" className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}>
            My Posts
          </NavLink>
          <Link to="/report" className="btn-nav-cta">
            <span aria-hidden="true">＋</span> Report Item
          </Link>
          <button
            type="button"
            className="mobile-menu-btn"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((o) => !o)}
          >
            <span className={`hamburger ${menuOpen ? "is-open" : ""}`} aria-hidden="true">
              <span />
              <span />
              <span />
            </span>
          </button>
        </div>
      </div>

      <div className={`mobile-nav-drawer ${menuOpen ? "is-open" : ""}`} aria-hidden={!menuOpen}>
        <div className="mobile-nav-inner">
          <NavLink
            to="/lost"
            className={({ isActive }) => `mobile-nav-link ${isActive ? "active" : ""}`}
            onClick={closeMenu}
            tabIndex={menuOpen ? 0 : -1}
          >
            <span className="nav-dot dot-lost" aria-hidden="true" /> Lost Items
          </NavLink>
          <NavLink
            to="/found"
            className={({ isActive }) => `mobile-nav-link ${isActive ? "active" : ""}`}
            onClick={closeMenu}
            tabIndex={menuOpen ? 0 : -1}
          >
            <span className="nav-dot dot-found" aria-hidden="true" /> Found Items
          </NavLink>
          <NavLink
            to="/my-posts"
            className={({ isActive }) => `mobile-nav-link ${isActive ? "active" : ""}`}
            onClick={closeMenu}
            tabIndex={menuOpen ? 0 : -1}
          >
            <span aria-hidden="true">🗂️</span> My Posts (This Device)
          </NavLink>
          <button
            type="button"
            className="mobile-nav-link mobile-nav-btn"
            onClick={handleAboutClick}
            tabIndex={menuOpen ? 0 : -1}
          >
            <span aria-hidden="true">ℹ️</span> About this project
          </button>
          <Link
            to="/report"
            className="mobile-nav-link mobile-nav-cta"
            onClick={closeMenu}
            tabIndex={menuOpen ? 0 : -1}
          >
            ＋ Report an Item
          </Link>
        </div>
      </div>
    </nav>
  );
}
