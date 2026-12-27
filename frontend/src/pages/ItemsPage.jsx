import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import ItemFeed from "../components/ItemFeed";
import SearchBar from "../components/SearchBar";
import { BLOCKS, CATEGORIES } from "../data/blocks";

const PREDEFINED_BLOCKS = BLOCKS.filter((b) => b !== "Others");

export default function ItemsPage({ type }) {
  const location = useLocation();
  const navigate = useNavigate();

  const qp = new URLSearchParams(location.search);
  const [search, setSearch] = useState(qp.get("search") || "");

  const initialBlock = qp.get("block") || "";
  const isPredefined = PREDEFINED_BLOCKS.includes(initialBlock) || initialBlock === "";

  const [blockOption, setBlockOption] = useState(isPredefined ? initialBlock : "Others");
  const [customBlock, setCustomBlock] = useState(isPredefined ? "" : initialBlock);
  const [category, setCategory] = useState(qp.get("category") || "");
  const [sort, setSort] = useState(qp.get("sort") || "newest");
  const [hasPhoto, setHasPhoto] = useState(qp.get("has_photo") === "true");

  useEffect(() => {
    const p = new URLSearchParams(location.search);
    setSearch(p.get("search") || "");
    const b = p.get("block") || "";
    const isPred = PREDEFINED_BLOCKS.includes(b) || b === "";
    setBlockOption(isPred ? b : "Others");
    setCustomBlock(isPred ? "" : b);
    setCategory(p.get("category") || "");
  }, [location.search]);

  const handleBlockOptionChange = (val) => {
    setBlockOption(val);
    if (val !== "Others") setCustomBlock("");
  };

  const clearFilters = () => {
    setBlockOption("");
    setCustomBlock("");
    setCategory("");
    setSearch("");
    setSort("newest");
    setHasPhoto(false);
  };

  const blockQuery = blockOption === "Others" ? customBlock : blockOption;
  const hasFilters = Boolean(blockOption || category || search || hasPhoto || sort !== "newest");
  const isLost = type === "lost";

  return (
    <div className="page-enter">
      {/* Page Header */}
      <div className={`page-header ${isLost ? "page-header-lost" : "page-header-found"}`}>
        <div className="page-header-grid" aria-hidden="true" />
        <div className="container page-header-inner">
          <div>
            <div className="page-header-badge">
              <span className={`badge-dot ${isLost ? "dot-lost" : "dot-found"}`} aria-hidden="true" />
              {isLost ? "Live Lost Reports" : "Live Found Reports"}
            </div>
            <h1>{isLost ? "Lost Items" : "Found Items"}</h1>
            <p>
              {isLost
                ? "Browse items reported lost by SR University students."
                : "Browse items found on campus — help return them to their owners."}
            </p>
          </div>
          <button
            className="btn btn-teal btn-lg"
            onClick={() => navigate(`/report?type=${isLost ? "lost" : "found"}`)}
          >
            ＋ {isLost ? "Report Lost" : "Post Found"}
          </button>
        </div>
      </div>

      <div className="container section" style={{ paddingTop: 0 }}>
        {/* Elevated Search + Filter Surface */}
        <div className="filter-surface">
          <div className="filter-search-row">
            <SearchBar value={search} onChange={setSearch} placeholder="Search by item, brand, room, block…" />
            <div className="filter-selects">
              <select
                className="form-select"
                value={blockOption}
                onChange={(e) => handleBlockOptionChange(e.target.value)}
                aria-label="Filter by block"
              >
                <option value="">All Blocks</option>
                {PREDEFINED_BLOCKS.map((b) => <option key={b} value={b}>{b}</option>)}
                <option value="Others">Others</option>
              </select>

              {blockOption === "Others" && (
                <input
                  type="text"
                  className="form-input"
                  style={{ width: 160 }}
                  placeholder="Specify block…"
                  value={customBlock}
                  onChange={(e) => setCustomBlock(e.target.value)}
                  aria-label="Specify block name"
                  maxLength={64}
                />
              )}

              <select
                className="form-select"
                value={sort}
                onChange={(e) => setSort(e.target.value)}
                aria-label="Sort items"
              >
                <option value="newest">Newest first</option>
                <option value="oldest">Oldest first</option>
                <option value="date_desc">Latest incident date</option>
                <option value="date_asc">Earliest incident date</option>
              </select>

              <button
                type="button"
                className={`photo-filter-pill ${hasPhoto ? "active" : ""}`}
                onClick={() => setHasPhoto((v) => !v)}
                aria-pressed={hasPhoto}
              >
                📷 Has Photo
              </button>

              {hasFilters && (
                <button className="filter-clear" onClick={clearFilters}>✕ Reset</button>
              )}
            </div>
          </div>

          {/* One-tap Category Pills */}
          <div className="category-pills" role="tablist" aria-label="Filter by category">
            <button
              type="button"
              role="tab"
              aria-selected={category === ""}
              className={`cat-pill ${category === "" ? "active" : ""}`}
              onClick={() => setCategory("")}
            >
              All
            </button>
            {CATEGORIES.map((c) => (
              <button
                key={c}
                type="button"
                role="tab"
                aria-selected={category === c}
                className={`cat-pill ${category === c ? "active" : ""}`}
                onClick={() => setCategory(category === c ? "" : c)}
              >
                {c}
              </button>
            ))}
          </div>
        </div>

        <ItemFeed
          type={type}
          block={blockQuery}
          category={category}
          search={search}
          sort={sort}
          hasPhoto={hasPhoto}
        />
      </div>
    </div>
  );
}
