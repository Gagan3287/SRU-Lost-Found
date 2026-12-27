import { BrowserRouter, Link, Route, Routes } from "react-router-dom";
import ScrollToTop from "./components/ScrollToTop";
import Navbar from "./components/Navbar";
import FAQWidget from "./components/FAQWidget";
import MobileBottomNav from "./components/MobileBottomNav";
import HeroPage from "./pages/HeroPage";
import ItemsPage from "./pages/ItemsPage";
import ItemDetailPage from "./pages/ItemDetailPage";
import ManagePostPage from "./pages/ManagePostPage";
import ReportFormPage from "./pages/ReportFormPage";
import AdminLoginPage from "./pages/AdminLoginPage";
import AdminDashboardPage from "./pages/AdminDashboardPage";

function Footer() {
  return (
    <footer className="footer">
      <div className="container">
        <p>
          SRU Lost &amp; Found · Built for SR University students ·{" "}
          <a href="https://sraap.in" target="_blank" rel="noopener noreferrer">sraap.in</a>
        </p>
        <p style={{ marginTop: 6, fontSize: "0.78rem" }}>
          Built with 🤍 by{" "}
          <a
            href="https://vengala-gagan.vercel.app/"
            target="_blank"
            rel="noopener noreferrer"
            style={{ color: "var(--teal-light)" }}
            className="footer-credit-link"
          >
            Vengala Gagan
          </a>
        </p>
      </div>
    </footer>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <Navbar />
      <main>
        <Routes>
          <Route path="/"                   element={<HeroPage />} />
          <Route path="/lost"               element={<ItemsPage key="lost" type="lost" />} />
          <Route path="/found"              element={<ItemsPage key="found" type="found" />} />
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
      <Footer />
      <FAQWidget />
      <MobileBottomNav />
    </BrowserRouter>
  );
}
