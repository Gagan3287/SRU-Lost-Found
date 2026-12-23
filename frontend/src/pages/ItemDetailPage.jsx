import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { format, parseISO } from "date-fns";
import { fetchItem } from "../api/client";
import UnusualBehaviourModal from "../components/UnusualBehaviourModal";
import FAQWidget from "../components/FAQWidget";

function formatDate(dateStr) {
  try { return format(parseISO(dateStr), "dd MMMM yyyy"); }
  catch { return dateStr; }
}

const STORAGE_KEY = (id) => `sru_lf_token_${id}`;

export default function ItemDetailPage() {
  const { id }      = useParams();
  const navigate    = useNavigate();
  const [item, setItem]       = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState(null);
  const [showReport, setShowReport] = useState(false);
  const [hasToken, setHasToken]     = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetchItem(id)
      .then((d) => {
        if (cancelled) return;
        setItem(d);
        // Check if this device has the manage token stored
        const stored = localStorage.getItem(STORAGE_KEY(id));
        setHasToken(!!stored);
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setItem(null);
        setError("Item not found or has been removed.");
        setLoading(false);
      });
    return () => { cancelled = true; };
  }, [id]);

  if (loading) return (
    <div className="container section" style={{ textAlign: "center", paddingTop: 80 }}>
      <div style={{ fontSize: "2rem" }}>⏳</div>
      <p style={{ color: "var(--text-muted)", marginTop: 12 }}>Loading…</p>
    </div>
  );

  if (error || !item) return (
    <div className="container section">
      <div className="empty-state">
        <div className="empty-state-icon">📭</div>
        <h3>{error || "Item not found"}</h3>
        <p>It may have been resolved or expired.</p>
        <button className="btn btn-primary" style={{ marginTop: 20 }} onClick={() => navigate(-1)}>Go back</button>
      </div>
    </div>
  );

  const title = item.category === "Others" && item.custom_item_name
    ? item.custom_item_name
    : item.category;

  const manageLink = hasToken
    ? `/item/${id}/manage?token=${localStorage.getItem(STORAGE_KEY(id))}`
    : null;

  return (
    <>
      <div className="page-header">
        <div className="container" style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <button className="btn btn-ghost" style={{ color: "rgba(255,255,255,0.8)" }} onClick={() => navigate(-1)}>← Back</button>
          <div>
            <h1 style={{ fontSize: "1.4rem" }}>{title}</h1>
            <div style={{ display: "flex", gap: 8, marginTop: 6, flexWrap: "wrap" }}>
              <span className={`badge badge-${item.type}`}>{item.type === "lost" ? "🔴 Lost" : "🟢 Found"}</span>
              <span className="badge badge-category">{item.category}</span>
              <span className={`badge badge-${item.status}`}>{item.status}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="container section" style={{ paddingTop: 24 }}>
        {/* Own-device manage link hint */}
        {manageLink && (
          <div className="manage-banner" style={{ background: "#EEF6FF", border: "2px solid #3B82F6" }}>
            <span className="manage-banner-icon">🔑</span>
            <div>
              <div className="manage-banner-title" style={{ color: "#1E40AF" }}>This is your post</div>
              <div className="manage-banner-body" style={{ color: "#1D4ED8" }}>
                Once the item is returned,{" "}
                <Link to={manageLink} style={{ fontWeight: 700, textDecoration: "underline" }}>
                  open your manage link
                </Link>{" "}
                to mark it as resolved.
              </div>
            </div>
          </div>
        )}

        <div className="detail-grid">
          {/* Left: image + description */}
          <div>
            {item.image_url ? (
              <img className="detail-hero-img" src={item.image_url} alt={title} />
            ) : (
              <div style={{
                background: "var(--surface-2)", borderRadius: "var(--radius-lg)",
                height: 220, display: "flex", alignItems: "center", justifyContent: "center",
                marginBottom: 24, fontSize: "4rem", color: "var(--text-muted)"
              }}>📦</div>
            )}

            {item.description && (
              <div className="card card-body" style={{ marginBottom: 20 }}>
                <div style={{ fontWeight: 700, marginBottom: 8, color: "var(--navy)" }}>Description</div>
                <p style={{ color: "var(--text-secondary)", fontSize: "0.95rem", lineHeight: 1.7 }}>{item.description}</p>
              </div>
            )}
          </div>

          {/* Right: details sidebar */}
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            {/* Contact box */}
            <div className="contact-box">
              <div className="contact-box-label">📞 Contact the {item.type === "lost" ? "owner" : "finder"}</div>
              <div className="contact-box-number">{item.contact_number}</div>
            </div>

            {/* Info list */}
            <div className="card card-body">
              <ul className="detail-info-list">
                {[
                  { icon: "📍", label: "Location", value: `${item.block}${item.room ? ` · Room ${item.room}` : ""}` },
                  { icon: "📅", label: "Date", value: formatDate(item.date_occurred) },
                  { icon: "⏰", label: "Time", value: item.time_occurred },
                  item.model_description && { icon: "🏷️", label: "Model / Details", value: item.model_description },
                ].filter(Boolean).map((row, i) => (
                  <li key={i} className="detail-info-row">
                    <div className="detail-info-icon">{row.icon}</div>
                    <div>
                      <div className="detail-info-label">{row.label}</div>
                      <div className="detail-info-value">{row.value}</div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            {/* Expires */}
            {item.expires_at && (
              <p style={{ fontSize: "0.78rem", color: "var(--text-muted)", textAlign: "center" }}>
                ⏳ Expires {formatDate(String(item.expires_at).split("T")[0])}
              </p>
            )}

            {/* Report link */}
            <div style={{ textAlign: "center" }}>
              <button className="unusual-link" onClick={() => setShowReport(true)}>
                🚨 Report unusual behaviour
              </button>
            </div>
          </div>
        </div>
      </div>

      {showReport && (
        <UnusualBehaviourModal item={item} onClose={() => setShowReport(false)} />
      )}

      <FAQWidget />
    </>
  );
}
