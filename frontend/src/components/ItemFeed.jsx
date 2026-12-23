import { useEffect, useState } from "react";
import { fetchItems } from "../api/client";
import ItemCard from "./ItemCard";

function SkeletonCard() {
  return (
    <div className="skeleton-card">
      <div className="skeleton skeleton-image" />
      <div className="skeleton skeleton-line wide" style={{ marginTop: 14 }} />
      <div className="skeleton skeleton-line" />
      <div className="skeleton skeleton-line short" style={{ marginBottom: 14 }} />
    </div>
  );
}

export default function ItemFeed({ type, block, category, search }) {
  const filterKey = `${type || ""}|${block || ""}|${category || ""}|${search || ""}`;
  const [data, setData]       = useState(null);
  const [paging, setPaging]   = useState({ filterKey, page: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState(null);
  const LIMIT = 12;

  const page = paging.filterKey === filterKey ? paging.page : 1;
  const setPage = (updater) => {
    setPaging((prev) => {
      const currentPage = prev.filterKey === filterKey ? prev.page : 1;
      const nextPage = typeof updater === "function" ? updater(currentPage) : updater;
      return { filterKey, page: nextPage };
    });
  };

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    const params = { page, limit: LIMIT };
    if (type)     params.type     = type;
    if (block)    params.block    = block;
    if (category) params.category = category;
    if (search)   params.search   = search;

    fetchItems(params)
      .then((d) => { if (!cancelled) { setData(d); setLoading(false); } })
      .catch(() => { if (!cancelled) { setError("Failed to load items."); setLoading(false); } });

    return () => { cancelled = true; };
  }, [type, block, category, search, page]);

  if (error) {
    return (
      <div className="empty-state">
        <div className="empty-state-icon">⚠️</div>
        <h3>Something went wrong</h3>
        <p>{error}</p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="items-grid">
        {Array.from({ length: LIMIT }).map((_, i) => <SkeletonCard key={i} />)}
      </div>
    );
  }

  if (!data?.items?.length) {
    return (
      <div className="empty-state">
        <div className="empty-state-icon">🔍</div>
        <h3>No items found</h3>
        <p>Try adjusting your filters or be the first to post one.</p>
      </div>
    );
  }

  const totalPages = data.pages || 1;

  return (
    <>
      <p style={{ color: "var(--text-muted)", fontSize: "0.85rem", marginBottom: 16 }}>
        Showing {data.items.length} of {data.total} item{data.total !== 1 ? "s" : ""}
      </p>

      <div className="items-grid">
        {data.items.map((item) => <ItemCard key={item.id} item={item} />)}
      </div>

      {totalPages > 1 && (
        <div className="pagination">
          <button className="page-btn" onClick={() => setPage((p) => p - 1)} disabled={page === 1}>‹</button>

          {Array.from({ length: totalPages }, (_, i) => i + 1)
            .filter((p) => Math.abs(p - page) <= 2)
            .map((p) => (
              <button key={p} className={`page-btn ${p === page ? "active" : ""}`} onClick={() => setPage(p)}>
                {p}
              </button>
            ))}

          <button className="page-btn" onClick={() => setPage((p) => p + 1)} disabled={page === totalPages}>›</button>
        </div>
      )}
    </>
  );
}
