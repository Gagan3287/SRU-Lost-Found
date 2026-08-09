import { useEffect, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { fetchStats } from "../api/client";
import StatsCounter from "../components/StatsCounter";
import SearchBar from "../components/SearchBar";
import FAQWidget from "../components/FAQWidget";

export default function HeroPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [stats, setStats] = useState({ total_reunited: 0, active_lost: 0, active_found: 0 });
  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState("lost");

  // Refetch stats every time this page is navigated to (location.key changes on
  // each React Router visit, even for same-path client-side navigations).
  useEffect(() => {
    fetchStats().then(setStats).catch(() => { });

    // Also refetch when the user returns to this browser tab.
    const onVisible = () => {
      if (document.visibilityState === "visible") {
        fetchStats().then(setStats).catch(() => { });
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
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
    <>
      {/* ── Hero ── */}
      <section className="hero">
        <div className="container hero-content">
          <div className="hero-logo-wrapper">
            <div className="hero-logo-circle">sru</div>
          </div>

          <h1>SR University<br /><span>Lost &amp; Found</span></h1>
          <p className="hero-tagline">
            Lost something on campus? Found something? Help reunite SR University students with their belongings — fast, free, and no login needed.
          </p>

          {/* Stats */}
          <StatsCounter
            totalReunited={stats.total_reunited}
            activeLost={stats.active_lost}
            activeFound={stats.active_found}
          />

          {/* Tab Buttons */}
          <div className="tab-group">
            <button
              className={`tab-btn ${activeTab === "lost" ? "active" : ""}`}
              onClick={() => goToTab("lost")}
            >
              🔴 Lost Items
            </button>
            <button
              className={`tab-btn ${activeTab === "found" ? "active" : ""}`}
              onClick={() => goToTab("found")}
            >
              🟢 Found Items
            </button>
          </div>

          {/* Search */}
          <SearchBar value={search} onChange={handleSearch} />

          <p style={{ marginTop: 14, fontSize: "0.825rem", color: "rgba(255, 255, 255, 0.75)", textAlign: "center" }}>
            ⏱️ Posts expire automatically after 10 days to keep the board fresh.
          </p>
        </div>
      </section>

      {/* ── How it works ── */}
      <section className="section">
        <div className="container">
          <h2 style={{ textAlign: "center", fontSize: "1.5rem", fontWeight: 800, marginBottom: 36, color: "var(--navy)" }}>
            How it works
          </h2>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 24 }}>
            {[
              { icon: "📝", title: "Post It", desc: "Report a lost or found item in under 2 minutes. No login required." },
              { icon: "🔍", title: "Search & Browse", desc: "Students search the board and find their item or contact the finder." },
              { icon: "📞", title: "Contact Directly", desc: "Contact number is shown openly so you can connect instantly." },
              { icon: "✅", title: "Mark as Returned", desc: "Once reunited, use your private link to remove the post." },
            ].map((step, i) => (
              <div key={i} className="card card-body" style={{ textAlign: "center" }}>
                <div style={{ fontSize: "2.2rem", marginBottom: 12 }}>{step.icon}</div>
                <div style={{ fontWeight: 700, marginBottom: 6, color: "var(--navy)" }}>{step.title}</div>
                <div style={{ fontSize: "0.88rem", color: "var(--text-secondary)" }}>{step.desc}</div>
              </div>
            ))}
          </div>

          <div style={{ textAlign: "center", marginTop: 40 }}>
            <button className="btn btn-teal btn-lg" onClick={() => navigate("/report")}>
              + Report an Item
            </button>
          </div>
        </div>
      </section>

      <FAQWidget />
    </>
  );
}
