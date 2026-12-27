import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { format, parseISO } from "date-fns";
import { fetchItem } from "../api/client";

const TOKEN_PREFIX = "sru_lf_token_";

function formatDate(dateStr) {
  try {
    return format(parseISO(dateStr), "dd MMM yyyy");
  } catch {
    return dateStr;
  }
}

function getStoredEntries() {
  const entries = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key && key.startsWith(TOKEN_PREFIX)) {
      const id = key.slice(TOKEN_PREFIX.length);
      const token = localStorage.getItem(key);
      if (id && token) entries.push({ id, token, key });
    }
  }
  return entries;
}

export default function MyPostsPage() {
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [prunedCount, setPrunedCount] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const entries = getStoredEntries();

    if (entries.length === 0) {
      setPosts([]);
      setLoading(false);
      return;
    }

    Promise.all(
      entries.map(async (entry) => {
        try {
          const item = await fetchItem(entry.id);
          return { status: "ok", item, token: entry.token, key: entry.key };
        } catch (err) {
          if (err?.response?.status === 404) {
            return { status: "gone", key: entry.key };
          }
          return { status: "error", key: entry.key };
        }
      })
    ).then((results) => {
      if (cancelled) return;
      let removed = 0;
      const alive = [];
      for (const r of results) {
        if (r.status === "ok") {
          alive.push({ item: r.item, token: r.token });
        } else if (r.status === "gone") {
          localStorage.removeItem(r.key);
          removed += 1;
        }
      }
      alive.sort((a, b) => String(b.item.created_at).localeCompare(String(a.item.created_at)));
      setPosts(alive);
      setPrunedCount(removed);
      setLoading(false);
    });

    return () => { cancelled = true; };
  }, []);

  return (
    <div className="page-enter">
      <div className="page-header">
        <div className="page-header-grid" aria-hidden="true" />
        <div className="container page-header-inner">
          <div>
            <div className="page-header-badge">
              <span className="pulse-dot pulse-found" aria-hidden="true" />
              No Login Required · Saved on This Device
            </div>
            <h1>My Posts</h1>
            <p>
              Quick access to active items you posted from this browser — no account needed.
            </p>
          </div>
          <Link to="/report" className="btn btn-teal btn-lg">
            ＋ Report Item
          </Link>
        </div>
      </div>

      <div className="container section" style={{ paddingTop: 0 }}>
        <div className="device-note-banner">
          <span aria-hidden="true">📱</span>
          <span>
            These posts are tracked locally using the private manage links stored in this browser.
            If you posted from another phone or cleared browser data, use your bookmarked manage link.
          </span>
        </div>

        {prunedCount > 0 && (
          <div className="admin-alert admin-alert-info">
            Cleaned up {prunedCount} resolved or expired post{prunedCount !== 1 ? "s" : ""} from this device.
          </div>
        )}

        {loading ? (
          <div className="my-posts-list">
            {Array.from({ length: 2 }).map((_, i) => (
              <div key={i} className="skeleton" style={{ height: 112, borderRadius: "var(--radius-md)" }} />
            ))}
          </div>
        ) : posts.length === 0 ? (
          <div className="empty-state anim-fade-up">
            <div className="empty-state-icon">🗂️</div>
            <h3>No active posts saved on this device</h3>
            <p>Whenever you submit a lost or found item here, it will appear automatically so you can mark it returned anytime.</p>
            <Link to="/report" className="btn btn-teal" style={{ marginTop: 20 }}>
              ＋ Report an Item
            </Link>
          </div>
        ) : (
          <div className="my-posts-list">
            {posts.map(({ item, token }) => {
              const isLost = item.type === "lost";
              const title =
                item.category === "Others" && item.custom_item_name
                  ? item.custom_item_name
                  : item.category;

              return (
                <div key={item.id} className={`my-post-card my-post-${item.type} anim-card-in`}>
                  <div className="my-post-thumb">
                    {item.image_url ? (
                      <img src={item.image_url} alt={title} loading="lazy" />
                    ) : (
                      <span aria-hidden="true">📦</span>
                    )}
                  </div>

                  <div className="my-post-info">
                    <div className="my-post-badges">
                      <span className={`badge badge-${item.type}`}>
                        <span className={`badge-dot ${isLost ? "dot-lost" : "dot-found"}`} aria-hidden="true" />
                        {isLost ? "Lost" : "Found"}
                      </span>
                      <span className="badge badge-category">{item.category}</span>
                    </div>
                    <h3>{title}</h3>
                    <p className="tabular-nums">
                      📍 {item.block}{item.room ? ` · Rm ${item.room}` : ""} · 📅 {formatDate(item.date_occurred)}
                    </p>
                  </div>

                  <div className="my-post-actions">
                    <Link
                      to={`/item/${item.id}/manage?token=${encodeURIComponent(token)}`}
                      className="btn btn-teal btn-sm"
                    >
                      Manage / Resolve
                    </Link>
                    <Link to={`/item/${item.id}`} className="btn btn-secondary btn-sm">
                      View Post
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
