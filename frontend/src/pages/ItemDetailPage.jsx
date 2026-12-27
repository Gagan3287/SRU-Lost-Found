import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { format, parseISO } from "date-fns";
import { fetchItem } from "../api/client";
import UnusualBehaviourModal from "../components/UnusualBehaviourModal";
import PossibleMatches from "../components/PossibleMatches";

function formatDate(dateStr) {
  try { return format(parseISO(dateStr), "dd MMMM yyyy"); }
  catch { return dateStr; }
}

function buildWhatsAppUrl(phone, item, title) {
  const digits = String(phone || "").replace(/\D/g, "");
  if (!digits) return null;
  const intl = digits.length === 10 ? `91${digits}` : digits;
  const kind = item.type === "lost" ? "lost" : "found";
  const text = `Hi! I saw your ${kind} post for "${title}" (${item.block}) on SRU Lost & Found. ${window.location.href}`;
  return `https://wa.me/${intl}?text=${encodeURIComponent(text)}`;
}

const STORAGE_KEY = (id) => `sru_lf_token_${id}`;

export default function ItemDetailPage() {
  const { id }      = useParams();
  const navigate    = useNavigate();
  const [item, setItem]               = useState(null);
  const [loading, setLoading]         = useState(true);
  const [error, setError]             = useState(null);
  const [showReport, setShowReport]   = useState(false);
  const [hasToken, setHasToken]       = useState(false);
  const [copiedPhone, setCopiedPhone] = useState(false);
  const [copiedLink, setCopiedLink]   = useState(false);
  const [imgLoaded, setImgLoaded]     = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    setImgLoaded(false);
    fetchItem(id)
      .then((d) => {
        if (cancelled) return;
        setItem(d);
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

  const copyText = async (text, setter) => {
    try {
      await navigator.clipboard.writeText(text);
      setter(true);
      setTimeout(() => setter(false), 1800);
    } catch {
      // ignore clipboard errors in restricted browsers
    }
  };

  if (loading) {
    return (
      <div className="container section" style={{ paddingTop: 48 }}>
        <div className="detail-grid">
          <div>
            <div className="skeleton" style={{ height: 320, borderRadius: "var(--radius-lg)", marginBottom: 20 }} />
            <div className="skeleton" style={{ height: 120, borderRadius: "var(--radius-md)" }} />
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <div className="skeleton" style={{ height: 140, borderRadius: "var(--radius-md)" }} />
            <div className="skeleton" style={{ height: 220, borderRadius: "var(--radius-md)" }} />
          </div>
        </div>
      </div>
    );
  }

  if (error || !item) {
    return (
      <div className="container section page-enter">
        <div className="empty-state">
          <div className="empty-state-icon">📭</div>
          <h3>{error || "Item not found"}</h3>
          <p>It may have been resolved or expired.</p>
          <button className="btn btn-primary" style={{ marginTop: 20 }} onClick={() => navigate(-1)}>Go back</button>
        </div>
      </div>
    );
  }

  const isLost = item.type === "lost";
  const title = item.category === "Others" && item.custom_item_name
    ? item.custom_item_name
    : item.category;

  const manageLink = hasToken
    ? `/item/${id}/manage?token=${localStorage.getItem(STORAGE_KEY(id))}`
    : null;
  const whatsappUrl = buildWhatsAppUrl(item.contact_number, item, title);

  return (
    <div className="page-enter">
      <div className={`page-header ${isLost ? "page-header-lost" : "page-header-found"}`}>
        <div className="page-header-grid" aria-hidden="true" />
        <div className="container" style={{ position: "relative", zIndex: 1 }}>
          <button className="back-pill" onClick={() => navigate(-1)}>← Back to list</button>
          <div style={{ marginTop: 14 }}>
            <div style={{ display: "flex", gap: 8, marginBottom: 10, flexWrap: "wrap" }}>
              <span className={`badge badge-${item.type}`}>
                <span className={`badge-dot ${isLost ? "dot-lost" : "dot-found"}`} aria-hidden="true" />
                {isLost ? "Lost" : "Found"}
              </span>
              <span className="badge badge-glass">{item.category}</span>
              <span className="badge badge-glass">{item.status}</span>
            </div>
            <h1>{title}</h1>
          </div>
        </div>
      </div>

      <div className="container section" style={{ paddingTop: 0 }}>
        {manageLink && (
          <div className="manage-banner own-post-banner anim-fade-up">
            <span className="manage-banner-icon">🔑</span>
            <div>
              <div className="manage-banner-title">This is your post on this device</div>
              <div className="manage-banner-body">
                Once the item is returned,{" "}
                <Link to={manageLink} style={{ fontWeight: 700, textDecoration: "underline" }}>
                  open your manage link
                </Link>{" "}
                to mark it as resolved and remove it from the board.
              </div>
            </div>
          </div>
        )}

        <div className="detail-grid">
          {/* Left: image + description */}
          <div className="anim-fade-up">
            <div className="detail-image-frame">
              {item.image_url ? (
                <>
                  {!imgLoaded && <div className="skeleton item-img-shimmer" aria-hidden="true" />}
                  <img
                    className={`detail-hero-img ${imgLoaded ? "is-loaded" : ""}`}
                    src={item.image_url}
                    alt={title}
                    decoding="async"
                    onLoad={() => setImgLoaded(true)}
                  />
                </>
              ) : (
                <div className="detail-no-image">
                  <span style={{ fontSize: "3.5rem" }}>📦</span>
                  <span>No photo uploaded for this item</span>
                </div>
              )}
            </div>

            {item.description && (
              <div className="card card-static card-body" style={{ marginTop: 20 }}>
                <div className="detail-section-title">Description</div>
                <p style={{ color: "var(--text-secondary)", fontSize: "0.96rem", lineHeight: 1.75, whiteSpace: "pre-wrap" }}>
                  {item.description}
                </p>
              </div>
            )}
          </div>

          {/* Right: sticky contact & info sidebar */}
          <aside className="detail-sidebar anim-fade-up" style={{ animationDelay: "80ms" }}>
            <div className="contact-box">
              <div className="contact-box-label">
                📞 Contact the {isLost ? "owner" : "finder"}
              </div>
              <div className="contact-box-number tabular-nums">{item.contact_number}</div>
              <div className="contact-actions">
                <a href={`tel:${item.contact_number}`} className="btn btn-teal btn-sm">
                  Call Now
                </a>
                <button
                  type="button"
                  className="btn btn-glass btn-sm"
                  onClick={() => copyText(item.contact_number, setCopiedPhone)}
                >
                  {copiedPhone ? "✓ Copied!" : "Copy Number"}
                </button>
              </div>
              {whatsappUrl && (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-whatsapp btn-sm btn-block"
                  style={{ marginTop: 10 }}
                >
                  💬 Message on WhatsApp
                </a>
              )}
            </div>

            <div className="card card-static card-body">
              <ul className="detail-info-list">
                {[
                  { icon: "📍", label: "Location", value: `${item.block}${item.room ? ` · Room ${item.room}` : ""}` },
                  { icon: "📅", label: "Date", value: formatDate(item.date_occurred) },
                  { icon: "⏰", label: "Approximate Time", value: item.time_occurred },
                  item.model_description && { icon: "🏷️", label: "Brand / Model", value: item.model_description },
                ].filter(Boolean).map((row, i) => (
                  <li key={i} className="detail-info-row">
                    <div className="detail-info-icon" aria-hidden="true">{row.icon}</div>
                    <div>
                      <div className="detail-info-label">{row.label}</div>
                      <div className="detail-info-value">{row.value}</div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            <div className="detail-util-row">
              <button
                type="button"
                className="btn btn-secondary btn-sm btn-block"
                onClick={() => copyText(window.location.href, setCopiedLink)}
              >
                {copiedLink ? "✓ Link Copied!" : "🔗 Share Post Link"}
              </button>
            </div>

            {item.expires_at && (
              <p className="detail-expiry tabular-nums">
                ⏳ Auto-expires {formatDate(String(item.expires_at).split("T")[0])}
              </p>
            )}

            <div style={{ textAlign: "center" }}>
              <button className="unusual-link" onClick={() => setShowReport(true)}>
                🚨 Report unusual behaviour
              </button>
            </div>
          </aside>
        </div>

        {/* Smart Opposite-Type Suggestions */}
        <PossibleMatches item={item} />
      </div>

      {showReport && (
        <UnusualBehaviourModal item={item} onClose={() => setShowReport(false)} />
      )}
    </div>
  );
}
