import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { formatDistanceToNow, parseISO } from "date-fns";
import { fetchItems } from "../api/client";

const CATEGORY_EMOJI = {
  "Electronics": "💻",
  "ID Cards": "🪪",
  "Bottles": "🍶",
  "Books": "📚",
  "Bags": "🎒",
  "Keys": "🔑",
  "Wallets/Purses": "👛",
  "Stationery": "✏️",
  "Clothing/Accessories": "👕",
  "Others": "📦",
};

function relativeTime(isoStr) {
  if (!isoStr) return "Recently";
  try {
    return formatDistanceToNow(parseISO(isoStr), { addSuffix: true });
  } catch {
    return "Recently";
  }
}

function TickerCard({ item, clone = false, onSelect }) {
  const isLost = item.type === "lost";
  const title =
    item.category === "Others" && item.custom_item_name
      ? item.custom_item_name
      : item.category;

  return (
    <button
      type="button"
      className={`ticker-card ticker-card-${item.type}`}
      onClick={() => onSelect(item.id)}
      aria-hidden={clone ? "true" : undefined}
      tabIndex={clone ? -1 : 0}
    >
      <div className="ticker-thumb">
        {item.image_url ? (
          <img
            src={item.image_url}
            alt={clone ? "" : title}
            loading="lazy"
            decoding="async"
          />
        ) : (
          <span className="ticker-emoji" aria-hidden="true">
            {CATEGORY_EMOJI[item.category] || "📦"}
          </span>
        )}
      </div>

      <div className="ticker-body">
        <div className="ticker-top-row">
          <span className={`ticker-type-pill pill-${item.type}`}>
            <span className={`badge-dot ${isLost ? "dot-lost" : "dot-found"}`} aria-hidden="true" />
            {isLost ? "Lost" : "Found"}
          </span>
          <span className="ticker-time">{relativeTime(item.created_at)}</span>
        </div>
        <div className="ticker-title">{title}</div>
        <div className="ticker-meta">
          <span aria-hidden="true">📍</span>
          <span className="ticker-loc">
            {item.block}{item.room ? ` · Rm ${item.room}` : ""}
          </span>
        </div>
      </div>

      <span className="ticker-chevron" aria-hidden="true">→</span>
    </button>
  );
}

export default function LatestTicker() {
  const navigate = useNavigate();
  const location = useLocation();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    let active = true;
    const load = () => {
      fetchItems({ page: 1, limit: 5 })
        .then((data) => {
          if (active) {
            setItems(data?.items || []);
            setLoading(false);
          }
        })
        .catch(() => {
          if (active) {
            setItems([]);
            setLoading(false);
          }
        });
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

  const handleSelect = (id) => navigate(`/item/${id}`);

  // When loading, render a sleek fixed-height skeleton so nothing jumps
  if (loading) {
    return (
      <section className="ticker-section" aria-label="Latest campus reports">
        <div className="container">
          <div className="ticker-header">
            <div className="ticker-heading">
              <span className="pulse-dot pulse-found" aria-hidden="true" />
              <span>Live Campus Activity</span>
            </div>
          </div>
          <div className="ticker-skeleton-row">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="ticker-skeleton skeleton" />
            ))}
          </div>
        </div>
      </section>
    );
  }

  // Graceful empty state if no active reports exist yet
  if (items.length === 0) {
    return (
      <section className="ticker-section" aria-label="Latest campus reports">
        <div className="container">
          <div className="ticker-empty">
            <div>
              <div className="ticker-heading" style={{ marginBottom: 4 }}>
                <span className="pulse-dot pulse-found" aria-hidden="true" />
                <span>Live Campus Activity</span>
              </div>
              <p>No active reports yet. Be the first to post a lost or found item on campus.</p>
            </div>
            <Link to="/report" className="btn btn-teal btn-sm">
              ＋ Post First Report
            </Link>
          </div>
        </div>
      </section>
    );
  }

  const shouldMarquee = items.length >= 2;

  return (
    <section className="ticker-section" aria-label="Latest 5 campus reports">
      <div className="container">
        <div className="ticker-header">
          <div className="ticker-heading-group">
            <div className="ticker-heading">
              <span className="pulse-dot pulse-found" aria-hidden="true" />
              <span>Latest Campus Reports</span>
              <span className="ticker-count-badge tabular-nums">Top {items.length}</span>
            </div>
            <p className="ticker-sub">Newest lost &amp; found posts combined — tap any card to view details</p>
          </div>

          <div className="ticker-controls">
            {shouldMarquee && (
              <button
                type="button"
                className={`ticker-ctrl-btn ${paused ? "is-paused" : ""}`}
                onClick={() => setPaused((p) => !p)}
                aria-label={paused ? "Resume auto-scroll" : "Pause auto-scroll"}
                title={paused ? "Resume auto-scroll" : "Pause auto-scroll"}
              >
                <span aria-hidden="true">{paused ? "▶" : "❚❚"}</span>
                <span>{paused ? "Play" : "Pause"}</span>
              </button>
            )}
            <Link to="/lost" className="ticker-view-link">Lost →</Link>
            <Link to="/found" className="ticker-view-link">Found →</Link>
          </div>
        </div>
      </div>

      {shouldMarquee ? (
        <div
          className={`ticker-viewport ${paused ? "is-paused" : ""}`}
          role="region"
          aria-roledescription="marquee"
          aria-label="Auto-scrolling latest 5 lost and found items"
        >
          <div className="ticker-track">
            <div className="ticker-set">
              {items.map((item) => (
                <TickerCard key={`a-${item.id}`} item={item} onSelect={handleSelect} />
              ))}
            </div>
            <div className="ticker-set" aria-hidden="true">
              {items.map((item) => (
                <TickerCard key={`b-${item.id}`} item={item} clone onSelect={handleSelect} />
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="container">
          <div className="ticker-single">
            {items.map((item) => (
              <TickerCard key={item.id} item={item} onSelect={handleSelect} />
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
