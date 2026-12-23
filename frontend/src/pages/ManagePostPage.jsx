import { useEffect, useState } from "react";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { fetchItem } from "../api/client";
import ResolveModal from "../components/ResolveModal";

const STORAGE_KEY = (id) => `sru_lf_token_${id}`;

export default function ManagePostPage() {
  const { id }              = useParams();
  const [searchParams]      = useSearchParams();
  const navigate            = useNavigate();
  const location            = useLocation();
  const tokenFromUrl        = searchParams.get("token");
  const imageWarning        = location.state?.imageWarning || null;

  const [item, setItem]           = useState(null);
  const [loading, setLoading]     = useState(true);
  const [error, setError]         = useState(null);
  const [showResolve, setShowResolve] = useState(false);
  const [resolved, setResolved]   = useState(false);

  // Persist token to localStorage on first visit
  useEffect(() => {
    if (tokenFromUrl) {
      localStorage.setItem(STORAGE_KEY(id), tokenFromUrl);
    }
  }, [id, tokenFromUrl]);

  const manageToken = tokenFromUrl || localStorage.getItem(STORAGE_KEY(id));

  useEffect(() => {
    if (!manageToken) { setError("No manage token found. Please use your original manage link."); setLoading(false); return; }
    fetchItem(id)
      .then((d) => { setItem(d); setLoading(false); })
      .catch(() => { setError("Item not found or has already been resolved."); setLoading(false); });
  }, [id, manageToken]);

  const handleResolved = () => {
    // Clean up localStorage
    localStorage.removeItem(STORAGE_KEY(id));
    setResolved(true);
    setShowResolve(false);
  };

  // ── Resolved success screen ──
  if (resolved) {
    return (
      <div className="container section" style={{ maxWidth: 560, textAlign: "center", paddingTop: 80 }}>
        <div style={{ fontSize: "3.5rem", marginBottom: 16 }}>🎉</div>
        <h2 style={{ color: "var(--teal-dark)", fontWeight: 800, marginBottom: 8 }}>Item Marked as Returned!</h2>
        <p style={{ color: "var(--text-secondary)", marginBottom: 28 }}>
          Your post has been removed from the board. Great job helping a fellow SRU student!
        </p>
        <button className="btn btn-primary" onClick={() => navigate("/")}>Back to Home</button>
      </div>
    );
  }

  if (loading) return (
    <div className="container section" style={{ textAlign: "center", paddingTop: 80 }}>
      <div style={{ fontSize: "2rem" }}>⏳</div>
      <p style={{ color: "var(--text-muted)", marginTop: 12 }}>Loading your post…</p>
    </div>
  );

  if (error || !item) return (
    <div className="container section" style={{ maxWidth: 500, paddingTop: 60 }}>
      <div className="empty-state">
        <div className="empty-state-icon">🔒</div>
        <h3>{error || "Not found"}</h3>
        <p>If the item was already resolved it may have been deleted.</p>
        <button className="btn btn-primary" style={{ marginTop: 20 }} onClick={() => navigate("/")}>Go Home</button>
      </div>
    </div>
  );

  const title = item.category === "Others" && item.custom_item_name
    ? item.custom_item_name
    : item.category;

  return (
    <div className="page-enter">
      <div className="page-header">
        <div className="page-header-grid" aria-hidden="true" />
        <div className="container" style={{ position: "relative", zIndex: 1 }}>
          <h1>🔑 Manage Your Post</h1>
          <p>This page is private — only you have this link.</p>
        </div>
      </div>

      <div className="container section" style={{ paddingTop: 24, maxWidth: 640 }}>
        {imageWarning && (
          <div className="admin-alert admin-alert-info">
            ⚠️ {imageWarning}
          </div>
        )}

        {/* Save link banner */}
        <div className="manage-banner">
          <span className="manage-banner-icon">⚠️</span>
          <div>
            <div className="manage-banner-title">Save this link!</div>
            <div className="manage-banner-body">
              Bookmark this page or copy the URL — it's the only way to mark this post as resolved.
              On this device it's also saved automatically.
            </div>
          </div>
        </div>

        {/* Post summary card */}
        <div className="card card-body" style={{ marginBottom: 24 }}>
          <div style={{ display: "flex", gap: 16, alignItems: "flex-start", flexWrap: "wrap" }}>
            {item.image_url && (
              <img src={item.image_url} alt={title} style={{ width: 80, height: 80, objectFit: "cover", borderRadius: "var(--radius-sm)", flexShrink: 0 }} />
            )}
            <div style={{ flex: 1 }}>
              <div style={{ display: "flex", gap: 8, marginBottom: 8, flexWrap: "wrap" }}>
                <span className={`badge badge-${item.type}`}>{item.type === "lost" ? "🔴 Lost" : "🟢 Found"}</span>
                <span className="badge badge-category">{item.category}</span>
              </div>
              <div style={{ fontWeight: 700, fontSize: "1.05rem", marginBottom: 4 }}>{title}</div>
              <div style={{ fontSize: "0.85rem", color: "var(--text-secondary)" }}>
                📍 {item.block}{item.room ? ` · Room ${item.room}` : ""} &nbsp;|&nbsp; 📅 {item.date_occurred}
              </div>
              {item.description && (
                <p style={{ fontSize: "0.85rem", color: "var(--text-muted)", marginTop: 8 }}>{item.description}</p>
              )}
            </div>
          </div>
        </div>

        {/* Action */}
        <div className="card card-body" style={{ textAlign: "center" }}>
          <div style={{ fontSize: "1.5rem", marginBottom: 8 }}>✅</div>
          <div style={{ fontWeight: 700, fontSize: "1.05rem", marginBottom: 6 }}>Has the item been returned?</div>
          <p style={{ fontSize: "0.88rem", color: "var(--text-secondary)", marginBottom: 20 }}>
            Once you click below, your post will be <strong>permanently deleted</strong> from the board.
          </p>
          <button className="btn btn-teal btn-lg" onClick={() => setShowResolve(true)}>
            ✅ Claimer Claimed — Mark as Returned
          </button>
          <div style={{ marginTop: 16 }}>
            <button className="btn btn-ghost" onClick={() => navigate(`/item/${id}`)}>
              View public post →
            </button>
          </div>
        </div>
      </div>

      {showResolve && (
        <ResolveModal
          item={item}
          manageToken={manageToken}
          onClose={() => setShowResolve(false)}
          onResolved={handleResolved}
        />
      )}
    </div>
  );
}
