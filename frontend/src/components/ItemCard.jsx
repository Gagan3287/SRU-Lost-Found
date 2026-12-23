import { memo, useState } from "react";
import { format, parseISO } from "date-fns";
import { useNavigate } from "react-router-dom";

function formatDate(dateStr) {
  try {
    return format(parseISO(dateStr), "dd MMM yyyy");
  } catch {
    return dateStr;
  }
}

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

function ItemCard({ item, index = 0 }) {
  const navigate = useNavigate();
  const [imgLoaded, setImgLoaded] = useState(false);

  const title =
    item.category === "Others" && item.custom_item_name
      ? item.custom_item_name
      : item.category;

  const isLost = item.type === "lost";
  const delayMs = Math.min(index, 11) * 40;

  return (
    <article
      className={`card item-card item-card-${item.type} anim-card-in`}
      style={{ animationDelay: `${delayMs}ms` }}
      onClick={() => navigate(`/item/${item.id}`)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          navigate(`/item/${item.id}`);
        }
      }}
    >
      <div className="item-card-image">
        {item.image_url ? (
          <>
            {!imgLoaded && <div className="item-img-shimmer skeleton" aria-hidden="true" />}
            <img
              src={item.image_url}
              alt={title}
              loading="lazy"
              decoding="async"
              className={imgLoaded ? "is-loaded" : ""}
              onLoad={() => setImgLoaded(true)}
              onError={() => setImgLoaded(true)}
            />
          </>
        ) : (
          <div className="item-card-image-placeholder">
            <span className="placeholder-emoji">{CATEGORY_EMOJI[item.category] || "📦"}</span>
            <span className="placeholder-label">No photo attached</span>
          </div>
        )}
        <div className="item-image-scrim" aria-hidden="true" />
        <span className={`badge badge-${item.type} badge-type`}>
          <span className={`badge-dot ${isLost ? "dot-lost" : "dot-found"}`} aria-hidden="true" />
          {isLost ? "Lost" : "Found"}
        </span>
      </div>

      <div className="item-card-body">
        <div className="item-card-header">
          <h3 className="item-card-title">{title}</h3>
          <span className="badge badge-category">{item.category}</span>
        </div>

        <div className="item-card-meta">
          <div className="meta-row">
            <span className="meta-icon" aria-hidden="true">📍</span>
            <span className="meta-text">{item.block}{item.room ? ` · Room ${item.room}` : ""}</span>
          </div>
          <div className="meta-row">
            <span className="meta-icon" aria-hidden="true">📅</span>
            <span className="meta-text tabular-nums">
              {formatDate(item.date_occurred)}{item.time_occurred ? ` · ${item.time_occurred}` : ""}
            </span>
          </div>
          {item.model_description && (
            <div className="meta-row">
              <span className="meta-icon" aria-hidden="true">🏷️</span>
              <span className="meta-text">{item.model_description}</span>
            </div>
          )}
        </div>

        {item.description && (
          <p className="item-card-desc">{item.description}</p>
        )}

        <div className="item-card-footer">
          <span className="item-card-cta">
            View details <span className="item-card-arrow" aria-hidden="true">→</span>
          </span>
        </div>
      </div>
    </article>
  );
}

export default memo(ItemCard);
