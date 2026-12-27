import { useEffect } from "react";

const LINKS = {
  linkedin: "https://www.linkedin.com/in/vengala-gagan-176a9433a/",
  portfolio: "https://vengala-gagan.vercel.app/",
  github: "https://github.com/Gagan3287",
};

export default function AboutModal({ open, onClose, totalVisits }) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const formattedVisits =
    typeof totalVisits === "number" && totalVisits >= 0
      ? totalVisits.toLocaleString("en-IN").replace(/,/g, " ")
      : "—";

  return (
    <div className="modal-overlay" onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="about-modal-title">
      <div className="modal about-modal" onClick={(e) => e.stopPropagation()}>
        <div className="about-modal-header">
          <h2 id="about-modal-title" className="about-modal-title">About this project</h2>
          <button
            type="button"
            className="about-close-btn"
            onClick={onClose}
            aria-label="Close About dialog"
          >
            ✕
          </button>
        </div>

        <div className="about-modal-body">
          <p>
            A student-built Lost &amp; Found board for the SR University campus. It is an{" "}
            <strong>unofficial student project</strong> built out of personal interest and is not
            affiliated with or endorsed by SR University.
          </p>

          <p>
            Campus blocks, room lists, and popular spots like Parking, Canteen, and Green Dabba
            1–3 are included to make reporting faster. You can also type any custom location if
            your spot isn&apos;t listed.
          </p>

          <p>
            Every post stays active for <strong>10 days</strong> and clears out automatically to
            keep the board fresh. Contact numbers are shown openly on item pages so owners and
            finders can connect directly — if anyone misuses a number, tap{" "}
            <em>&ldquo;Report unusual behaviour&rdquo;</em> on that post.
          </p>

          <p>
            Spotted a bug, wrong room number, or missing campus spot?{" "}
            <a href={LINKS.github} target="_blank" rel="noopener noreferrer" className="about-inline-link">
              Share it on GitHub
            </a>
            .
          </p>

          <p className="about-tip">
            Search by item, brand, room, or block. Tap a category pill to filter fast, upload an
            optional photo (up to 5 MB), and save your private manage link to mark items returned.
          </p>
        </div>

        <div className="about-divider" />

        <div className="about-credits">
          Made by <strong>Vengala Gagan</strong>
          <span className="about-sep">·</span>
          <a href={LINKS.linkedin} target="_blank" rel="noopener noreferrer">LinkedIn</a>
          <span className="about-sep">·</span>
          <a href={LINKS.portfolio} target="_blank" rel="noopener noreferrer">Portfolio</a>
          <span className="about-sep">·</span>
          <a href={LINKS.github} target="_blank" rel="noopener noreferrer">GitHub</a>
        </div>

        <div className="about-visits tabular-nums">
          <span className="pulse-dot pulse-found" aria-hidden="true" />
          <span>{formattedVisits} visits so far</span>
        </div>
      </div>
    </div>
  );
}
