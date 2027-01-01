import { useEffect, useState } from "react";
import { fetchItems } from "../api/client";
import ItemCard from "./ItemCard";

function SkeletonCard({ index = 0 }) {
  return (
    <div className="skeleton-card" style={{ animationDelay: `${index * 45}ms` }}>
      <div className="skeleton skeleton-image" />
      <div className="skeleton-body">
        <div className="skeleton skeleton-line wide" />
        <div className="skeleton skeleton-line" />
        <div className="skeleton skeleton-line short" />
      </div>
    </div>
  );
}

export default function ItemFeed({ type, block, category, search, sort = "newest", hasPhoto = false }) {
  const filterKey = `${type || ""}|${block || ""}|${category || ""}|${search || ""}|${sort}|${hasPhoto}`;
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
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    const params = { page, limit: LIMIT };
    if (type)     params.type      = type;
    if (block)    params.block     = block;
    if (category) params.category  = category;
    if (search)   params.search    = search;
    if (sort && sort !== "newest") params.sort = sort;
    if (hasPhoto) params.has_photo = true;

    fetchItems(params)
      .then((d) => {
        if (!cancelled) {
          setData(d);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setError("Failed to load items. Please check your connection and try again.");
          setLoading(false);
        }
      });

    return () => { cancelled = true; };
  }, [type, block, category, search, sort, hasPhoto, page]);

  if (error) {
    return (
      <div className="empty-state anim-fade-up">
        <div className="empty-state-icon">⚠️</div>
        <h3>Something went wrong</h3>
        <p>{error}</p>
      </div>
    );
  }

  if (loading && !data) {
    return (
      <div className="items-grid">
        {Array.from({ length: 8 }).map((_, i) => <SkeletonCard key={i} index={i} />)}
      </div>
    );
  }

  if (!loading && !data?.items?.length) {
    return (
      <div className="empty-state anim-fade-up">
        <div className="empty-state-icon">🔍</div>
        <h3>No matching items</h3>
        <p>Try clearing a filter or broadening your search query.</p>
      </div>
    );
  }

  const totalPages = data?.pages || 1;
  const items = data?.items || [];

  return (
    <div className={`feed-wrapper ${loading ? "is-refetching" : ""}`}>
      <div className="feed-meta-bar">
        <p className="feed-count tabular-nums">
          Showing <strong>{items.length}</strong> of <strong>{data?.total ?? 0}</strong> item{(data?.total ?? 0) !== 1 ? "s" : ""}
        </p>
        {loading && <span className="feed-sync-pill"><span className="pulse-dot" /> Updating…</span>}
      </div>

      <div className="items-grid">
        {items.map((item, idx) => (
          <ItemCard key={item.id} item={item} index={idx} />
        ))}
      </div>

      {totalPages > 1 && (
        <div className="pagination">
          <button
            className="page-btn"
            onClick={() => setPage((p) => p - 1)}
            disabled={page === 1}
            aria-label="Previous page"
          >
            ‹
          </button>

          {Array.from({ length: totalPages }, (_, i) => i + 1)
            .filter((p) => Math.abs(p - page) <= 2)
            .map((p) => (
              <button
                key={p}
                className={`page-btn tabular-nums ${p === page ? "active" : ""}`}
                onClick={() => setPage(p)}
              >
                {p}
              </button>
            ))}

          <button
            className="page-btn"
            onClick={() => setPage((p) => p + 1)}
            disabled={page === totalPages}
            aria-label="Next page"
          >
            ›
          </button>
        </div>
      )}
    </div>
  );
}
