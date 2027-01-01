import { useEffect, useRef, useState } from "react";

function CountUp({ target, duration = 1200 }) {
  const [count, setCount] = useState(0);
  const prevTarget = useRef(0);
  const raf = useRef(null);

  useEffect(() => {
    const startVal = prevTarget.current;
    if (target === startVal) {
      setCount(target);
      return;
    }
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced || target === 0) {
      prevTarget.current = target;
      setCount(target);
      return;
    }

    const start = performance.now();
    const diff = target - startVal;
    const step = (now) => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setCount(Math.round(startVal + diff * eased));
      if (progress < 1) {
        raf.current = requestAnimationFrame(step);
      } else {
        prevTarget.current = target;
      }
    };
    raf.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf.current);
  }, [target, duration]);

  return <span className="tabular-nums">{count.toLocaleString()}</span>;
}

export default function StatsCounter({ totalReunited, activeLost, activeFound }) {
  return (
    <div className="stats-bar">
      <div className="stat-card">
        <div className="stat-icon" aria-hidden="true">🤝</div>
        <div className="stat-number"><CountUp target={totalReunited} /></div>
        <div className="stat-label">Items Reunited</div>
      </div>
      <div className="stat-card">
        <div className="stat-icon" aria-hidden="true">
          <span className="pulse-dot pulse-lost" />
        </div>
        <div className="stat-number"><CountUp target={activeLost} /></div>
        <div className="stat-label">Active Lost</div>
      </div>
      <div className="stat-card">
        <div className="stat-icon" aria-hidden="true">
          <span className="pulse-dot pulse-found" />
        </div>
        <div className="stat-number"><CountUp target={activeFound} /></div>
        <div className="stat-label">Found Posts</div>
      </div>
    </div>
  );
}
