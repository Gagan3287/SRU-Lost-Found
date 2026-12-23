import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import ItemFeed from "../components/ItemFeed";
import SearchBar from "../components/SearchBar";
import FAQWidget from "../components/FAQWidget";
import { BLOCKS, CATEGORIES } from "../data/blocks";

const PREDEFINED_BLOCKS = BLOCKS.filter((b) => b !== "Others");

export default function ItemsPage({ type }) {
  const location = useLocation();
  const navigate = useNavigate();

  // Read query params for initial state
  const qp = new URLSearchParams(location.search);
  const [search,   setSearch]   = useState(qp.get("search") || "");
  
  const initialBlock = qp.get("block") || "";
  const isPredefined = PREDEFINED_BLOCKS.includes(initialBlock) || initialBlock === "";

  const [blockOption, setBlockOption] = useState(isPredefined ? initialBlock : "Others");
  const [customBlock, setCustomBlock] = useState(isPredefined ? "" : initialBlock);
  const [category, setCategory] = useState(qp.get("category") || "");

  // Sync query params when URL changes (e.g. from HeroPage search)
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
    if (val !== "Others") {
      setCustomBlock("");
    }
  };

  const clearFilters = () => {
    setBlockOption("");
    setCustomBlock("");
    setCategory("");
    setSearch("");
  };

  const blockQuery = blockOption === "Others" ? customBlock : blockOption;
  const hasFilters = blockOption || category || search;

  const isLost = type === "lost";

  return (
    <>
      {/* Page Header */}
      <div className="page-header">
        <div className="container">
          <h1>{isLost ? "🔴 Lost Items" : "🟢 Found Items"}</h1>
          <p>
            {isLost
              ? "Browse items reported lost by SR University students."
              : "Browse items found on campus — help return them to their owners."}
          </p>
        </div>
      </div>

      <div className="container section" style={{ paddingTop: 0 }}>
        {/* Search + Filters */}
        <div style={{ marginBottom: 24 }}>
          <SearchBar value={search} onChange={setSearch} />
        </div>

        <div className="filter-bar">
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
              style={{ width: "160px" }}
              placeholder="Specify block..."
              value={customBlock}
              onChange={(e) => setCustomBlock(e.target.value)}
              aria-label="Specify block name"
              maxLength={64}
            />
          )}

          <select
            className="form-select"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            aria-label="Filter by category"
          >
            <option value="">All Categories</option>
            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>

          {hasFilters && (
            <button className="filter-clear" onClick={clearFilters}>✕ Clear filters</button>
          )}

          <div style={{ marginLeft: "auto" }}>
            <button className="btn btn-teal btn-sm" onClick={() => navigate(`/report?type=${isLost ? "lost" : "found"}`)}>
              + {isLost ? "Report Lost" : "Post Found"}
            </button>
          </div>
        </div>

        <ItemFeed type={type} block={blockQuery} category={category} search={search} />
      </div>

      <FAQWidget />
    </>
  );
}
