import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";

const FAQ_ITEMS = [
  {
    q: "How do I report a lost item?",
    a: "Tap '+ Report' in the navbar (or bottom bar on mobile), choose 'I Lost Something', fill in the details and submit. You'll get a private manage link — save it!",
  },
  {
    q: "How do I post a found item?",
    a: "Tap '+ Report', choose 'I Found Something', describe the item and where you found it, then submit. The owner can contact you directly via your number.",
  },
  {
    q: "How long do posts stay active?",
    a: "All posts automatically expire after 10 days. After that they are permanently removed to keep the board clean.",
  },
  {
    q: "How do I mark my item as returned?",
    a: "Use the private 'Manage Post' link you received when you submitted. Tap 'Claimer Claimed' to remove your post once the item is returned.",
  },
  {
    q: "Is my contact number visible to everyone?",
    a: "Yes — in the current version contact numbers are visible on item detail pages so owners and finders can connect directly.",
  },
  {
    q: "What if someone misuses my contact number?",
    a: "Open the item detail page and tap 'Report unusual behaviour'. Describe the issue and admins will review it.",
  },
];

export default function FAQWidget() {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState(null);
  const widgetRef = useRef(null);

  // Close panel when navigating to another page
  useEffect(() => {
    setOpen(false);
    setSelected(null);
  }, [pathname]);

  // Close panel when clicking outside
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e) => {
      if (widgetRef.current && !widgetRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  // Hide FAQ widget on admin views
  if (pathname.startsWith("/admin")) return null;

  const faqItem = selected !== null ? FAQ_ITEMS[selected] : null;

  return (
    <div className="faq-widget" ref={widgetRef}>
      {open && (
        <div className="faq-panel" role="dialog" aria-label="Help and FAQ">
          <div className="faq-panel-header">
            <span className="faq-panel-title">💬 Help &amp; FAQ</span>
            <button
              type="button"
              className="faq-close-btn"
              onClick={() => setOpen(false)}
              aria-label="Close FAQ"
            >
              ✕
            </button>
          </div>

          {faqItem ? (
            <>
              <div className="faq-answer">{faqItem.a}</div>
              <button
                type="button"
                className="faq-back-btn"
                onClick={() => setSelected(null)}
              >
                ← Back to questions
              </button>
            </>
          ) : (
            <div className="faq-questions">
              {FAQ_ITEMS.map((item, i) => (
                <button
                  type="button"
                  key={i}
                  className="faq-q-btn"
                  onClick={() => setSelected(i)}
                >
                  {item.q}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <button
        type="button"
        className={`faq-toggle-btn ${open ? "is-open" : ""}`}
        onClick={() => { setOpen((o) => !o); setSelected(null); }}
        aria-label={open ? "Close help FAQ" : "Open help FAQ"}
        aria-expanded={open}
        title="Help & FAQ"
      >
        {open ? "✕" : "💬"}
      </button>
    </div>
  );
}
