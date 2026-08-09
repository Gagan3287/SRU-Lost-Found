import { useState } from "react";

const FAQ_ITEMS = [
  {
    q: "How do I report a lost item?",
    a: "Click '+ Report Item' in the navbar or from the homepage, choose 'I Lost Something', fill in the details and submit. You'll get a private manage link — save it!",
  },
  {
    q: "How do I post a found item?",
    a: "Click '+ Report Item', choose 'I Found Something', describe the item and where you found it, then submit. The owner can contact you directly via your number.",
  },
  {
    q: "How long do posts stay active?",
    a: "All posts automatically expire after 10 days. After that they are permanently removed to keep the board clean.",
  },
  {
    q: "How do I mark my item as returned?",
    a: "Use the private 'Manage Post' link you received when you submitted. Click 'Claimer Claimed' to remove your post once the item is returned.",
  },
  {
    q: "Is my contact number visible to everyone?",
    a: "Yes — in the current version contact numbers are visible on item detail pages so owners and finders can connect directly. A login-based privacy option is planned.",
  },
  {
    q: "What if someone misuses my contact number?",
    a: "Open the item detail page and click 'Report unusual behaviour'. Describe the issue and we'll review it.",
  },
];

export default function FAQWidget() {
  const [open, setOpen]         = useState(false);
  const [selected, setSelected] = useState(null);

  const faqItem = selected !== null ? FAQ_ITEMS[selected] : null;

  return (
    <div className="faq-widget">
      {open && (
        <div className="faq-panel">
          <div className="faq-panel-header">
            <span className="faq-panel-title">💬 Help / FAQ</span>
            <button className="faq-close-btn" onClick={() => setOpen(false)} aria-label="Close FAQ">✕</button>
          </div>

          {faqItem ? (
            <>
              <div className="faq-answer">{faqItem.a}</div>
              <button className="faq-back-btn" onClick={() => setSelected(null)}>← Back to questions</button>
            </>
          ) : (
            <div className="faq-questions">
              {FAQ_ITEMS.map((item, i) => (
                <button key={i} className="faq-q-btn" onClick={() => setSelected(i)}>
                  {item.q}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <button
        className="faq-toggle-btn"
        onClick={() => { setOpen((o) => !o); setSelected(null); }}
        aria-label="Toggle FAQ"
        title="Help & FAQ"
      >
        {open ? "✕" : "💬"}
      </button>
    </div>
  );
}
