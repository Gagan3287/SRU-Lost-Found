import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { fetchItem } from "../api/client";
import ResolveModal from "../components/ResolveModal";
import PossibleMatches from "../components/PossibleMatches";

const STORAGE_KEY = (id) => `sru_lf_token_${id}`;

export default function ManagePostPage() {
  const { id }              = useParams();
  const [searchParams]      = useSearchParams();
  const navigate            = useNavigate();
  const location            = useLocation();
  const tokenFromUrl        = searchParams.get("token");
  const imageWarning        = location.state?.imageWarning || null;

  const [item, setItem]               = useState(null);
  const [loading, setLoading]         = useState(true);
  const [error, setError]             = useState(null);
  const [showResolve, setShowResolve] = useState(false);
  const [resolved, setResolved]       = useState(false);
  const [copiedLink, setCopiedLink]   = useState(false);

  // Persist token to localStorage on first visit
  useEffect(() => {
    if (tokenFromUrl) {
      localStorage.setItem(STORAGE_KEY(id), tokenFromUrl);
    }
  }, [id, tokenFromUrl]);

  const manageToken = tokenFromUrl || localStorage.getItem(STORAGE_KEY(id));
  const fullManageUrl = manageToken
    ? `${window.location.origin}/item/${id}/manage?token=${encodeURIComponent(manageToken)}`
    : "";

  useEffect(() => {
    if (!manageToken) { setError("No manage token found. Please use your original manage link."); setLoading(false); return; }
    fetchItem(id)
      .then((d) => { setItem(d); setLoading(false); })
      .catch(() => { setError("Item not found or has already been resolved."); setLoading(false); });
  }, [id, manageToken]);

  const handleResolved = () => {
    localStorage.removeItem(STORAGE_KEY(id));
    setResolved(true);
    setShowResolve(false);
  };

  const handleCopyManageLink = async () => {
    if (!fullManageUrl) return;
    try {
      await navigator.clipboard.writeText(fullManageUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleShareManageLink = async () => {
    if (!fullManageUrl) return;
    if (navigator.share) {
      try {
        await navigator.share({
          title: "SRU Lost & Found — Private Manage Link",
          text: "Keep this private link safe to mark your post as returned.",
          url: fullManageUrl,
        });
        return;
      } catch {
        // user cancelled or share unavailable; fallback to copy
      }
    }
    handleCopyManageLink();
  };

  if (resolved) {
    return (
      <div className="container section page-enter" style={{ maxWidth: 560, textAlign: "center", paddingTop: 80 }}>
        <div style={{ fontSize: "3.5rem", marginBottom: 16 }}>🎉</div>
        <h2 style={{ color: "var(--teal-dark)", fontWeight: 800, marginBottom: 8 }}>Item Marked as Returned!</h2>
        <p style={{ color: "var(--text-secondary)", marginBottom: 28 }}>
          Your post has been removed from the board and the reunited counter has been updated. Great job helping a fellow SRU student!
        </p>
        <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
          <button className="btn btn-primary" onClick={() => navigate("/")}>Back to Home</button>
          <Link to="/my-posts" className="btn btn-secondary">View My Posts</Link>
        </div>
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
    <div className="container section page-enter" style={{ maxWidth: 500, paddingTop: 60 }}>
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
          <p>This page is private — keep this link safe to resolve your item later.</p>
        </div>
      </div>

      <div className="container section" style={{ paddingTop: 0, maxWidth: 820 }}>
        {imageWarning && (
          <div className="admin-alert admin-alert-info">
            ⚠️ {imageWarning}
          </div>
        )}

        {/* Save / Copy / Share Private Manage Link Card */}
        <div className="manage-link-card anim-fade-up">
          <div className="manage-link-head">
            <span className="manage-banner-icon" aria-hidden="true">⚠️</span>
            <div>
              <div className="manage-banner-title">Save your private manage link</div>
              <div className="manage-banner-body">
                Do not share this link publicly — anyone with it can mark your post as returned.
                It&apos;s also saved automatically in <Link to="/my-posts" style={{ fontWeight: 700, textDecoration: "underline" }}>My Posts</Link> on this device.
              </div>
            </div>
          </div>

          <div className="manage-link-box">
            <input
              type="text"
              className="form-input manage-link-input"
              value={fullManageUrl}
              readOnly
              onFocus={(e) => e.target.select()}
              aria-label="Private manage post URL"
            />
            <div className="manage-link-actions">
              <button type="button" className="btn btn-primary btn-sm" onClick={handleCopyManageLink}>
                {copiedLink ? "✓ Copied!" : "Copy Link"}
              </button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={handleShareManageLink}>
                Share / Save
              </button>
            </div>
          </div>
        </div>

        {/* Post summary card */}
        <div className="card card-static card-body" style={{ marginBottom: 22 }}>
          <div style={{ display: "flex", gap: 16, alignItems: "flex-start", flexWrap: "wrap" }}>
            {item.image_url && (
              <img src={item.image_url} alt={title} style={{ width: 88, height: 88, objectFit: "cover", borderRadius: "var(--radius-sm)", flexShrink: 0 }} />
            )}
            <div style={{ flex: 1, minWidth: 200 }}>
              <div style={{ display: "flex", gap: 8, marginBottom: 8, flexWrap: "wrap" }}>
                <span className={`badge badge-${item.type}`}>{item.type === "lost" ? "🔴 Lost" : "🟢 Found"}</span>
                <span className="badge badge-category">{item.category}</span>
              </div>
              <div style={{ fontWeight: 700, fontSize: "1.08rem", marginBottom: 4, color: "var(--navy-dark)" }}>{title}</div>
              <div style={{ fontSize: "0.86rem", color: "var(--text-secondary)" }}>
                📍 {item.block}{item.room ? ` · Room ${item.room}` : ""} &nbsp;|&nbsp; 📅 {item.date_occurred}
              </div>
              {item.description && (
                <p style={{ fontSize: "0.86rem", color: "var(--text-muted)", marginTop: 8 }}>{item.description}</p>
              )}
            </div>
          </div>
        </div>

        {/* Action */}
        <div className="card card-static card-body" style={{ textAlign: "center" }}>
          <div style={{ fontSize: "1.6rem", marginBottom: 8 }}>✅</div>
          <div style={{ fontWeight: 700, fontSize: "1.08rem", marginBottom: 6, color: "var(--navy-dark)" }}>
            Has the item been returned?
          </div>
          <p style={{ fontSize: "0.9rem", color: "var(--text-secondary)", marginBottom: 20 }}>
            Once you confirm below, your post will be <strong>permanently deleted</strong> from the board and counted as reunited.
          </p>
          <button className="btn btn-teal btn-lg" onClick={() => setShowResolve(true)}>
            ✅ Claimer Claimed — Mark as Returned
          </button>
          <div style={{ marginTop: 16, display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
            <button className="btn btn-ghost" onClick={() => navigate(`/item/${id}`)}>
              View public post →
            </button>
            <Link to="/my-posts" className="btn btn-ghost">
              All My Posts →
            </Link>
          </div>
        </div>

        {/* Smart Opposite-Type Suggestions right after posting */}
        <PossibleMatches item={item} />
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
