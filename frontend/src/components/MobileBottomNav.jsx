import { NavLink, useLocation } from "react-router-dom";

export default function MobileBottomNav() {
  const { pathname } = useLocation();
  // Hide bottom tab bar on admin views so moderation tables get maximum vertical room
  if (pathname.startsWith("/admin")) return null;

  return (
    <nav className="mobile-bottom-nav" aria-label="Mobile quick navigation">
      <NavLink
        to="/"
        end
        className={({ isActive }) => `mbn-item ${isActive ? "active" : ""}`}
      >
        <span className="mbn-icon" aria-hidden="true">🏠</span>
        <span className="mbn-label">Home</span>
      </NavLink>
      <NavLink
        to="/lost"
        className={({ isActive }) => `mbn-item ${isActive ? "active" : ""}`}
      >
        <span className="mbn-icon" aria-hidden="true">🔴</span>
        <span className="mbn-label">Lost</span>
      </NavLink>
      <NavLink
        to="/found"
        className={({ isActive }) => `mbn-item ${isActive ? "active" : ""}`}
      >
        <span className="mbn-icon" aria-hidden="true">🟢</span>
        <span className="mbn-label">Found</span>
      </NavLink>
      <NavLink
        to="/report"
        className={({ isActive }) => `mbn-item mbn-cta ${isActive ? "active" : ""}`}
      >
        <span className="mbn-icon" aria-hidden="true">＋</span>
        <span className="mbn-label">Report</span>
      </NavLink>
    </nav>
  );
}
