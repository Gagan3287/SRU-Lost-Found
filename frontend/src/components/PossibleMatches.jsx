import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { fetchItems } from "../api/client";
import ItemCard from "./ItemCard";

export default function PossibleMatches({ item }) {
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);

  const oppositeType = item?.type === "lost" ? "found" : "lost";
  const category = item?.category;
  const block = item?.block;
  const itemId = item?.id;

  useEffect(() => {
    if (!itemId || !category) {
      setMatches([]);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);

    fetchItems({ type: oppositeType, category, page: 1, limit: 12 })
      .then((data) => {
        if (cancelled) return;
        const pool = (data?.items || []).filter((candidate) => candidate.id !== itemId);
        // Prioritize items in the same block first
        const sameBlockLower = (block || "").toLowerCase();
        pool.sort((a, b) => {
          const aSame = (a.block || "").toLowerCase() === sameBlockLower ? 1 : 0;
          const bSame = (b.block || "").toLowerCase() === sameBlockLower ? 1 : 0;
          return bSame - aSame;
        });
        setMatches(pool.slice(0, 4));
        setLoading(false);
      })
      .catch(() => {
        if (!cancelled) {
          setMatches([]);
          setLoading(false);
        }
      });

    return () => { cancelled = true; };
  }, [itemId, oppositeType, category, block]);

  if (loading || matches.length === 0) return null;

  return (
    <section className="matches-section anim-fade-up" aria-label="Possible matches">
      <div className="matches-header">
        <div>
          <span className="matches-eyebrow">Smart Match</span>
          <h2>
            Possible {oppositeType === "found" ? "Found" : "Lost"} Matches
          </h2>
          <p>
            Active {oppositeType} posts in <strong>{category}</strong>
            {block ? ` (prioritizing ${block})` : ""}.
          </p>
        </div>
        <Link
          to={`/${oppositeType}?category=${encodeURIComponent(category)}`}
          className="btn btn-secondary btn-sm"
        >
          View all →
        </Link>
      </div>

      <div className="matches-grid">
        {matches.map((m, idx) => (
          <ItemCard key={m.id} item={m} index={idx} />
        ))}
      </div>
    </section>
  );
}
