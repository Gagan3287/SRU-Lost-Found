import { NavLink, Link } from "react-router-dom";

export default function Navbar() {
  return (
    <nav className="navbar">
      <div className="container navbar-inner">
        <Link to="/" className="navbar-logo">
          <div className="logo-circle">sru</div>
          <span className="navbar-brand">SRU <span>Lost&Found</span></span>
        </Link>

        <div className="navbar-nav">
          <NavLink to="/lost"  className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}>Lost Items</NavLink>
          <NavLink to="/found" className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}>Found Items</NavLink>
          <Link to="/report" className="btn-nav-cta" style={{ marginLeft: 8 }}>+ Report Item</Link>
        </div>
      </div>
    </nav>
  );
}
