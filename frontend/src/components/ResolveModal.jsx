import { useState } from "react";
import { resolveItem } from "../api/client";

export default function ResolveModal({ item, manageToken, onClose, onResolved }) {
  const [claimerRollNo, setClaimerRollNo]   = useState("");
  const [claimerContact, setClaimerContact] = useState("");
  const [loading, setLoading]               = useState(false);
  const [error, setError]                   = useState(null);

  const handleResolve = async () => {
    setLoading(true);
    setError(null);
    try {
      await resolveItem(item.id, {
        manage_token: manageToken,
        claimer_roll_no:  claimerRollNo  || null,
        claimer_contact:  claimerContact || null,
      });
      onResolved();
    } catch (e) {
      setError(e?.response?.data?.detail || "Failed to resolve. Please try again.");
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-title">✅ Mark as Returned</div>
        <div className="modal-body">
          The post will be <strong>permanently deleted</strong> once you confirm. Optionally, record the claimer's details for your reference.
        </div>

        <div className="form-group">
          <label className="form-label">Claimer's Roll No. <span style={{ color: "var(--text-muted)", fontWeight: 400 }}>(optional)</span></label>
          <input
            className="form-input"
            placeholder="e.g. 22CS1A0501"
            value={claimerRollNo}
            onChange={(e) => setClaimerRollNo(e.target.value)}
            maxLength={20}
          />
        </div>

        <div className="form-group">
          <label className="form-label">Claimer's Contact <span style={{ color: "var(--text-muted)", fontWeight: 400 }}>(optional)</span></label>
          <input
            className="form-input"
            placeholder="Phone number"
            value={claimerContact}
            onChange={(e) => setClaimerContact(e.target.value)}
            maxLength={15}
          />
        </div>

        {error && <p className="form-error" style={{ marginBottom: 12 }}>⚠️ {error}</p>}

        <div className="modal-actions">
          <button className="btn btn-ghost" onClick={onClose} disabled={loading}>Cancel</button>
          <button className="btn btn-danger" onClick={handleResolve} disabled={loading}>
            {loading ? "Processing…" : "Confirm — Item Returned"}
          </button>
        </div>
      </div>
    </div>
  );
}
