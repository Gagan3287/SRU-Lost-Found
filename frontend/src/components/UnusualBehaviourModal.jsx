import { useState } from "react";
import { createReport } from "../api/client";

export default function UnusualBehaviourModal({ item, onClose }) {
  const [reportedContact, setReportedContact] = useState(item?.contact_number || "");
  const [description, setDescription]         = useState("");
  const [loading, setLoading]                 = useState(false);
  const [done, setDone]                       = useState(false);
  const [error, setError]                     = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (description.trim().length < 10) {
      setError("Please describe the issue in at least 10 characters.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await createReport({
        item_id: item?.id || null,
        reported_contact: reportedContact || null,
        description: description.trim(),
      });
      setDone(true);
    } catch (err) {
      setError(err?.response?.data?.detail || "Failed to submit report. Please try again.");
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        {done ? (
          <div style={{ textAlign: "center", padding: "20px 0" }}>
            <div style={{ fontSize: "2.5rem", marginBottom: 12 }}>🛡️</div>
            <div className="modal-title">Report Submitted</div>
            <div className="modal-body">Thank you for helping keep SR University safe. We'll review this report.</div>
            <button className="btn btn-primary" onClick={onClose}>Close</button>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <div className="modal-title">🚨 Report Unusual Behaviour</div>
            <div className="modal-body">
              Report prank calls, harassment, or misuse related to this post. This is only visible to admins.
            </div>

            <div className="form-group">
              <label className="form-label">Contact Number Involved</label>
              <input
                className="form-input"
                value={reportedContact}
                onChange={(e) => setReportedContact(e.target.value)}
                placeholder="Phone number"
                maxLength={15}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Describe the issue <span className="required">*</span></label>
              <textarea
                className="form-textarea"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="What happened? (min. 10 characters)"
                rows={4}
                maxLength={2000}
                required
              />
            </div>

            {error && <p className="form-error" style={{ marginBottom: 12 }}>⚠️ {error}</p>}

            <div className="modal-actions">
              <button type="button" className="btn btn-ghost" onClick={onClose} disabled={loading}>Cancel</button>
              <button type="submit" className="btn btn-danger" disabled={loading}>
                {loading ? "Submitting…" : "Submit Report"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
