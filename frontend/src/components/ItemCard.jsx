import { format, parseISO } from "date-fns";
import { useNavigate } from "react-router-dom";

function formatDate(dateStr) {
  try {
    return format(parseISO(dateStr), "dd MMM yyyy");
  } catch {
    return dateStr;
  }
}

export default function ItemCard({ item }) {
  const navigate = useNavigate();

  const title =
    item.category === "Others" && item.custom_item_name
      ? item.custom_item_name
      : item.category;

  return (
    <div className="card item-card" onClick={() => navigate(`/item/${item.id}`)} role="button" tabIndex={0}
      onKeyDown={(e) => e.key === "Enter" && navigate(`/item/${item.id}`)}>
      {/* Image */}
      <div className="item-card-image">
        {item.image_url ? (
          <img src={item.image_url} alt={title} loading="lazy" />
        ) : (
          <div className="item-card-image-placeholder">
            <span>{categoryEmoji(item.category)}</span>
            <span>No photo</span>
          </div>
        )}
        <span className={`badge badge-${item.type} badge-type`}>
          {item.type === "lost" ? "🔴 Lost" : "🟢 Found"}
        </span>
      </div>

      {/* Body */}
      <div className="item-card-body">
        <div className="item-card-header">
          <div className="item-card-title">{title}</div>
          <span className="badge badge-category">{item.category}</span>
        </div>

        <div className="item-card-meta">
          <div className="meta-row">
            <span className="meta-icon">📍</span>
            <span>{item.block}{item.room ? ` · Room ${item.room}` : ""}</span>
          </div>
          <div className="meta-row">
            <span className="meta-icon">📅</span>
            <span>{formatDate(item.date_occurred)}{item.time_occurred ? ` · ${item.time_occurred}` : ""}</span>
          </div>
          {item.model_description && (
            <div className="meta-row">
              <span className="meta-icon">🏷️</span>
              <span>{item.model_description}</span>
            </div>
          )}
        </div>

        {item.description && (
          <div className="item-card-desc">{item.description}</div>
        )}
      </div>
    </div>
  );
}

function categoryEmoji(cat) {
  const map = {
    "Electronics": "💻", "ID Cards": "🪪", "Bottles": "🍶", "Books": "📚",
    "Bags": "🎒", "Keys": "🔑", "Wallets/Purses": "👛", "Stationery": "✏️",
    "Clothing/Accessories": "👕", "Others": "📦",
  };
  return map[cat] || "📦";
}
