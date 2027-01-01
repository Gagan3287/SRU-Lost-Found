import { useCallback, useEffect, useState } from "react";
import { BrowserRouter, Link, Route, Routes } from "react-router-dom";
import ScrollToTop from "./components/ScrollToTop";
import Navbar from "./components/Navbar";
import FAQWidget from "./components/FAQWidget";
import MobileBottomNav from "./components/MobileBottomNav";
import AboutModal from "./components/AboutModal";
import { fetchStats, recordVisit } from "./api/client";
import HeroPage from "./pages/HeroPage";
import ItemsPage from "./pages/ItemsPage";
import ItemDetailPage from "./pages/ItemDetailPage";
import ManagePostPage from "./pages/ManagePostPage";
import MyPostsPage from "./pages/MyPostsPage";
import ReportFormPage from "./pages/ReportFormPage";
import AdminLoginPage from "./pages/AdminLoginPage";
import AdminDashboardPage from "./pages/AdminDashboardPage";

// Module-level guard prevents double counting in React StrictMode during dev
let visitSentThisLoad = false;

function Footer({ onOpenAbout, totalVisits }) {
  return (
    <footer className="footer">
      <div className="container">
        <p>
          SRU Lost &amp; Found · Unofficial student project ·{" "}
          <button type="button" className="footer-about-btn" onClick={onOpenAbout}>
            About
          </button>
          {" · "}
          <a href="https://sraap.in" target="_blank" rel="noopener noreferrer">sraap.in</a>
        </p>
        <p style={{ marginTop: 6, fontSize: "0.78rem" }}>
          Made by{" "}
          <a
            href="https://vengala-gagan.vercel.app/"
            target="_blank"
            rel="noopener noreferrer"
            style={{ color: "var(--teal-light)" }}
            className="footer-credit-link"
          >
            Vengala Gagan
          </a>
          {" · "}
          <a
            href="https://github.com/Gagan3287"
            target="_blank"
            rel="noopener noreferrer"
            className="footer-credit-link"
          >
            GitHub
          </a>
          {typeof totalVisits === "number" && totalVisits > 0 && (
            <>
              {" · "}
              <span className="tabular-nums" style={{ opacity: 0.78 }}>
                {totalVisits.toLocaleString("en-IN").replace(/,/g, " ")} visits
              </span>
            </>
          )}
        </p>
      </div>
    </footer>
  );
}

export default function App() {
  const [aboutOpen, setAboutOpen] = useState(false);
  const [totalVisits, setTotalVisits] = useState(null);

  useEffect(() => {
    let active = true;
    const key = "sru_lf_visit_counted";

    if (!visitSentThisLoad && !sessionStorage.getItem(key)) {
      visitSentThisLoad = true;
      sessionStorage.setItem(key, "1");
      recordVisit()
        .then((d) => {
          if (active && typeof d?.total_visits === "number") {
            setTotalVisits(d.total_visits);
          }
        })
        .catch(() => {
          sessionStorage.removeItem(key);
          visitSentThisLoad = false;
        });
    } else {
      fetchStats()
        .then((d) => {
          if (active && typeof d?.total_visits === "number") {
            setTotalVisits(d.total_visits);
          }
        })
        .catch(() => {});
    }

    return () => { active = false; };
  }, []);

  const openAbout = useCallback(() => {
    setAboutOpen(true);
    // Refresh live visits count whenever the About modal opens
    fetchStats()
      .then((d) => {
        if (typeof d?.total_visits === "number") setTotalVisits(d.total_visits);
      })
      .catch(() => {});
  }, []);

  const closeAbout = useCallback(() => setAboutOpen(false), []);

  return (
    <BrowserRouter>
      <ScrollToTop />
      <Navbar onOpenAbout={openAbout} />
      <main>
        <Routes>
          <Route path="/"                   element={<HeroPage onOpenAbout={openAbout} />} />
          <Route path="/lost"               element={<ItemsPage key="lost" type="lost" />} />
          <Route path="/found"              element={<ItemsPage key="found" type="found" />} />
          <Route path="/my-posts"           element={<MyPostsPage />} />
          <Route path="/report"             element={<ReportFormPage />} />
          <Route path="/item/:id"           element={<ItemDetailPage />} />
          <Route path="/item/:id/manage"    element={<ManagePostPage />} />
          <Route path="/admin/login"        element={<AdminLoginPage />} />
          <Route path="/admin/dashboard"    element={<AdminDashboardPage />} />
          {/* 404 fallback */}
          <Route path="*" element={
            <div className="container section" style={{ textAlign: "center", paddingTop: 80 }}>
              <div style={{ fontSize: "3rem", marginBottom: 16 }}>🤷</div>
              <h2 style={{ color: "var(--navy)", marginBottom: 8 }}>Page Not Found</h2>
              <p style={{ color: "var(--text-muted)", marginBottom: 24 }}>The page you're looking for doesn't exist.</p>
              <Link to="/" className="btn btn-primary">Go Home</Link>
            </div>
          } />
        </Routes>
      </main>
      <Footer onOpenAbout={openAbout} totalVisits={totalVisits} />
      <AboutModal open={aboutOpen} onClose={closeAbout} totalVisits={totalVisits} />
      <FAQWidget />
      <MobileBottomNav />
    </BrowserRouter>
  );
}
