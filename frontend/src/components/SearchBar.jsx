import { useEffect, useRef, useState } from "react";

export default function SearchBar({ value, onChange, placeholder = "Search by item, category, block…" }) {
  const [local, setLocal] = useState(value || "");
  const timer = useRef(null);

  useEffect(() => { setLocal(value || ""); }, [value]);

  useEffect(() => () => {
    clearTimeout(timer.current);
  }, []);

  const handleChange = (e) => {
    setLocal(e.target.value);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => onChange(e.target.value), 380);
  };

  return (
    <div className="search-bar">
      <span className="search-icon">🔍</span>
      <input
        type="text"
        value={local}
        onChange={handleChange}
        placeholder={placeholder}
        aria-label="Search items"
      />
    </div>
  );
}
