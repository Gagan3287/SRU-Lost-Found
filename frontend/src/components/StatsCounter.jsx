import { useEffect, useRef, useState } from "react";

function CountUp({ target, duration = 1800 }) {
  const [count, setCount] = useState(0);
  const raf = useRef(null);

  useEffect(() => {
    if (target === 0) { setCount(0); return; }
    const start = performance.now();
    const step = (now) => {
      const progress = Math.min((now - start) / duration, 1);
      // ease-out cubic
      const eased = 1 - Math.pow(1 - progress, 3);
      setCount(Math.floor(eased * target));
      if (progress < 1) raf.current = requestAnimationFrame(step);
    };
    raf.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf.current);
  }, [target, duration]);

  return <span>{count.toLocaleString()}</span>;
}

export default function StatsCounter({ totalReunited, activeLost, activeFound }) {
  return (
    <div className="stats-bar">
      <div className="stat-item">
        <div className="stat-number"><CountUp target={totalReunited} /></div>
        <div className="stat-label">Items Reunited</div>
      </div>
      <div className="stat-divider" />
      <div className="stat-item">
        <div className="stat-number"><CountUp target={activeLost} /></div>
        <div className="stat-label">Active Lost Reports</div>
      </div>
      <div className="stat-divider" />
      <div className="stat-item">
        <div className="stat-number"><CountUp target={activeFound} /></div>
        <div className="stat-label">Found Posts</div>
      </div>
    </div>
  );
}
