import { useEffect, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { fetchStats } from "../api/client";
import StatsCounter from "../components/StatsCounter";
import SearchBar from "../components/SearchBar";
import LatestTicker from "../components/LatestTicker";

const QUICK_CATEGORIES = [
  { label: "ID Cards", emoji: "🪪" },
  { label: "Electronics", emoji: "💻" },
  { label: "Keys", emoji: "🔑" },
  { label: "Bottles", emoji: "🍶" },
  { label: "Bags", emoji: "🎒" },
  { label: "Wallets/Purses", emoji: "👛" },
];

const HOW_IT_WORKS = [
  {
    num: "01",
    icon: "📝",
    title: "Post in Seconds",
    desc: "Report a lost or found item with block, room & optional photo. Zero login required.",
  },
  {
    num: "02",
    icon: "🔍",
    title: "Smart Search & Filters",
    desc: "Find matches instantly by category, campus block, room number, or keyword.",
  },
  {
    num: "03",
    icon: "📞",
    title: "Connect Directly",
    desc: "Call or message the owner or finder straight from the item page with one tap.",
  },
  {
    num: "04",
    icon: "✅",
    title: "Resolve Securely",
    desc: "Your private manage link removes the post and updates the reunited counter forever.",
  },
];

export default function HeroPage({ onOpenAbout }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [stats, setStats] = useState({ total_reunited: 0, active_lost: 0, active_found: 0 });
  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState("lost");

  useEffect(() => {
    let active = true;
    const load = () => {
      fetchStats()
        .then((d) => { if (active) setStats(d); })
        .catch(() => {});
    };
    load();

    const onVisible = () => {
      if (document.visibilityState === "visible") load();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      active = false;
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [location.key]);

  const handleSearch = (val) => {
    setSearch(val);
    if (val.trim()) {
      navigate(`/${activeTab}?search=${encodeURIComponent(val.trim())}`);
    }
  };

  const goToTab = (tab) => {
    setActiveTab(tab);
    navigate(`/${tab}`);
  };

  return (
    <div className="page-enter">
      {/* ── Hero ── */}
      <section className="hero">
        <div className="hero-bg-grid" aria-hidden="true" />
        <div className="hero-orb hero-orb-1" aria-hidden="true" />
        <div className="hero-orb hero-orb-2" aria-hidden="true" />
        <div className="hero-orb hero-orb-3" aria-hidden="true" />

        <div className="container hero-content">
          <button
            type="button"
            className="hero-pill hero-pill-btn anim-fade-up"
            style={{ animationDelay: "0ms" }}
            onClick={onOpenAbout}
          >
            <span className="pulse-dot pulse-found" aria-hidden="true" />
            Unofficial Student Project · About
            <span aria-hidden="true" style={{ opacity: 0.75 }}>→</span>
          </button>

          <div className="hero-logo-wrapper anim-fade-up" style={{ animationDelay: "60ms" }}>
            <div className="hero-logo-ring" aria-hidden="true" />
            <div className="hero-logo-circle">sru</div>
          </div>

          <h1 className="anim-fade-up" style={{ animationDelay: "120ms" }}>
            Find What Matters.<br />
            <span>Reunite on Campus.</span>
          </h1>
          <p className="hero-tagline anim-fade-up" style={{ animationDelay: "180ms" }}>
            Lost something around Block 1, Library, or SRIX? Post it in under two minutes
            — fast, free, and built exclusively for SR University students.
          </p>

          {/* Live Stats */}
          <div className="anim-fade-up" style={{ animationDelay: "240ms" }}>
            <StatsCounter
              totalReunited={stats.total_reunited}
              activeLost={stats.active_lost}
              activeFound={stats.active_found}
            />
          </div>

          {/* Primary Actions / Tab Switcher */}
          <div className="tab-group anim-fade-up" style={{ animationDelay: "300ms" }}>
            <button
              className={`tab-btn ${activeTab === "lost" ? "active" : ""}`}
              onClick={() => goToTab("lost")}
            >
              <span className="nav-dot dot-lost" aria-hidden="true" /> Lost Items
            </button>
            <button
              className={`tab-btn ${activeTab === "found" ? "active" : ""}`}
              onClick={() => goToTab("found")}
            >
              <span className="nav-dot dot-found" aria-hidden="true" /> Found Items
            </button>
          </div>

          {/* Search */}
          <div className="hero-search-wrap anim-fade-up" style={{ animationDelay: "350ms" }}>
            <SearchBar value={search} onChange={handleSearch} />
          </div>

          {/* Quick Category Chips */}
          <div className="quick-chips anim-fade-up" style={{ animationDelay: "400ms" }}>
            <span className="quick-chips-label">Popular:</span>
            {QUICK_CATEGORIES.map((cat) => (
              <button
                key={cat.label}
                type="button"
                className="quick-chip"
                onClick={() => navigate(`/${activeTab}?category=${encodeURIComponent(cat.label)}`)}
              >
                <span aria-hidden="true">{cat.emoji}</span> {cat.label}
              </button>
            ))}
          </div>

          <p className="hero-footnote anim-fade-up" style={{ animationDelay: "440ms" }}>
            ⏱️ Posts automatically expire after 10 days to keep the board clean &amp; relevant.
          </p>
        </div>
      </section>

      {/* ── Live Auto-Scrolling Latest 5 Combined Reports ── */}
      <LatestTicker />

      {/* ── How it works ── */}
      <section className="section">
        <div className="container">
          <div className="section-heading">
            <span className="section-eyebrow">Simple 4-step flow</span>
            <h2>How SRU Lost &amp; Found works</h2>
            <p>Designed to be effortless on phones when you're rushing between classes.</p>
          </div>

          <div className="steps-grid">
            {HOW_IT_WORKS.map((step, i) => (
              <div
                key={step.num}
                className="step-card anim-fade-up"
                style={{ animationDelay: `${i * 70}ms` }}
              >
                <div className="step-top">
                  <span className="step-icon-box" aria-hidden="true">{step.icon}</span>
                  <span className="step-num tabular-nums">{step.num}</span>
                </div>
                <h3>{step.title}</h3>
                <p>{step.desc}</p>
              </div>
            ))}
          </div>

          {/* Bottom CTA Banner */}
          <div className="cta-banner">
            <div className="cta-banner-content">
              <h3>Lost or found something today?</h3>
              <p>Every minute counts. Put it on the campus board so the right student sees it immediately.</p>
            </div>
            <div className="cta-banner-actions">
              <button className="btn btn-teal btn-lg" onClick={() => navigate("/report?type=lost")}>
                Report Lost Item
              </button>
              <button className="btn btn-glass btn-lg" onClick={() => navigate("/report?type=found")}>
                Post Found Item
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
