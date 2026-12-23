import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { createItem } from "../api/client";
import { BLOCKS, BLOCK_ROOMS, CATEGORIES } from "../data/blocks";

const STORAGE_KEY = (id) => `sru_lf_token_${id}`;

function getLocalTodayISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

// Time options in 30-min intervals from 7:00 AM to 7:00 PM
const TIME_OPTIONS = (() => {
  const opts = [];
  for (let h = 7; h < 19; h++) {
    for (let m of [0, 30]) {
      const hour = h % 12 === 0 ? 12 : h % 12;
      const ampm = h < 12 ? "AM" : "PM";
      const label = `${hour}:${m === 0 ? "00" : "30"} ${ampm}`;
      opts.push(label);
    }
  }
  opts.push("7:00 PM");
  return opts;
})();

export default function ReportFormPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const [type, setType]               = useState(() => {
    const queryType = searchParams.get("type");
    if (queryType === "found" || queryType === "lost") return queryType;
    if (location.state?.type === "found" || location.state?.type === "lost") return location.state.type;
    return "lost";
  });

  useEffect(() => {
    const queryType = searchParams.get("type");
    if (queryType === "found" || queryType === "lost") {
      setType(queryType);
    } else if (location.state?.type === "found" || location.state?.type === "lost") {
      setType(location.state.type);
    }
  }, [searchParams, location.state]);
  const [category, setCategory]       = useState("");
  const [customName, setCustomName]   = useState("");
  const [modelDesc, setModelDesc]     = useState("");
  const [block, setBlock]             = useState("");
  const [customBlock, setCustomBlock] = useState("");
  const [roomOption, setRoomOption]   = useState("");  // seeded room OR "manual" OR "None"
  const [manualRoom, setManualRoom]   = useState("");
  const [dateOccurred, setDateOccurred] = useState("");
  const [timeOccurred, setTimeOccurred] = useState("");
  const [contact, setContact]         = useState("");
  const [description, setDescription] = useState("");
  const [imageFile, setImageFile]     = useState(null);
  const [imagePreview, setImagePreview] = useState(null);

  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);

  // Spam protection: track first interaction time
  const firstInteractionAt = useRef(null);
  const honeypotRef = useRef(null);

  const markInteraction = () => {
    if (!firstInteractionAt.current) firstInteractionAt.current = Date.now();
  };

  // Dependent room options
  const seededRooms = block ? (BLOCK_ROOMS[block] || []) : [];
  const showRoomDropdown = !!block;

  const handleBlockChange = (b) => {
    setBlock(b);
    setCustomBlock("");
    setRoomOption("");
    setManualRoom("");
  };

  const handleCategoryChange = (c) => {
    setCategory(c);
    if (c !== "Others") setCustomName("");
  };

  // Revoke object URL on unmount or when preview changes to avoid memory leaks
  useEffect(() => {
    return () => {
      if (imagePreview) URL.revokeObjectURL(imagePreview);
    };
  }, [imagePreview]);

  const handleImageChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { setErrors((prev) => ({ ...prev, image: "Image must be under 5 MB." })); return; }
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
    setErrors((prev) => ({ ...prev, image: undefined }));
  };

  const validate = () => {
    const e = {};
    if (!category)     e.category = "Please select a category.";
    if (category === "Others" && !customName.trim()) e.customName = "Please specify the item name.";
    if (!block)        e.block    = "Please select a block.";
    if (block === "Others" && !customBlock.trim()) e.customBlock = "Please specify the block name.";
    if (!dateOccurred) e.date     = "Please select a date.";
    else if (dateOccurred > getLocalTodayISO()) e.date = "Date cannot be in the future.";
    if (!timeOccurred) e.time     = "Please select a time.";
    
    const cleanedContact = contact.trim();
    if (!cleanedContact) {
      e.contact = "Please enter a 10-digit mobile number.";
    } else if (cleanedContact.length !== 10 || !/^\d{10}$/.test(cleanedContact)) {
      e.contact = "Please enter a valid 10-digit mobile number.";
    }

    return e;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;

    // Honeypot check
    if (honeypotRef.current?.value) return;

    // Validate immediately before any delay so users get instant feedback
    const errs = validate();
    if (Object.keys(errs).length) { setErrors(errs); return; }
    setErrors({});
    setSubmitting(true);
    setSubmitError(null);

    // Minimum time check (3 seconds from first interaction)
    const elapsed = firstInteractionAt.current ? Date.now() - firstInteractionAt.current : 0;
    if (elapsed < 3000) {
      await new Promise((res) => setTimeout(res, 3000 - elapsed));
    }

    // Determine room value
    let room = null;
    if (roomOption === "None") room = null;
    else if (roomOption === "manual") room = manualRoom.trim() || null;
    else if (roomOption) room = roomOption;

    const fd = new FormData();
    fd.append("type", type);
    fd.append("category", category);
    if (category === "Others" && customName.trim()) fd.append("custom_item_name", customName.trim());
    if (modelDesc.trim()) fd.append("model_description", modelDesc.trim());
    fd.append("block", block === "Others" ? customBlock.trim() : block);
    if (room)         fd.append("room", room);
    fd.append("date_occurred", dateOccurred);
    fd.append("time_occurred", timeOccurred);
    fd.append("contact_number", contact.trim());
    if (description.trim())  fd.append("description", description.trim());
    if (imageFile)    fd.append("image", imageFile);

    try {
      const result = await createItem(fd);
      // Save manage token to localStorage
      localStorage.setItem(STORAGE_KEY(result.id), result.manage_token);
      // Redirect to manage page (forwarding any image upload warning)
      navigate(`/item/${result.id}/manage?token=${result.manage_token}`, {
        state: result.image_warning ? { imageWarning: result.image_warning } : undefined,
      });
    } catch (err) {
      setSubmitError(err?.response?.data?.detail || "Submission failed. Please try again.");
      setSubmitting(false);
    }
  };

  return (
    <div className="page-enter">
      <div className="page-header">
        <div className="page-header-grid" aria-hidden="true" />
        <div className="container" style={{ position: "relative", zIndex: 1 }}>
          <h1>📝 Report an Item</h1>
          <p>Fill in the details below. No login required. · Posts expire automatically after 10 days.</p>
        </div>
      </div>

      <div className="container section" style={{ paddingTop: 24 }}>
        <div className="form-card">
          <form onSubmit={handleSubmit} noValidate onChange={markInteraction} onFocus={markInteraction}>
            {/* Honeypot (hidden) */}
            <input
              ref={honeypotRef}
              type="text"
              name="website"
              autoComplete="off"
              tabIndex={-1}
              style={{ position: "absolute", left: "-9999px", opacity: 0, height: 0 }}
            />

            {/* Type toggle */}
            <div className="type-toggle">
              <button
                type="button"
                className={`type-toggle-btn ${type === "lost" ? "selected-lost" : ""}`}
                onClick={() => setType("lost")}
              >
                <span className="type-emoji">😟</span>
                I Lost Something
              </button>
              <button
                type="button"
                className={`type-toggle-btn ${type === "found" ? "selected-found" : ""}`}
                onClick={() => setType("found")}
              >
                <span className="type-emoji">😊</span>
                I Found Something
              </button>
            </div>

            {/* Category */}
            <div className="form-group">
              <label className="form-label">Category <span className="required">*</span></label>
              <select className="form-select" value={category} onChange={(e) => handleCategoryChange(e.target.value)} required>
                <option value="">Select a category…</option>
                {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              {errors.category && <span className="form-error">{errors.category}</span>}
            </div>

            {/* Custom name (Others) */}
            {category === "Others" && (
              <div className="form-group">
                <label className="form-label">Item Name <span className="required">*</span></label>
                <input className="form-input" placeholder="e.g. Water bottle, Calculator…" value={customName}
                  onChange={(e) => setCustomName(e.target.value)} maxLength={128} />
                {errors.customName && <span className="form-error">{errors.customName}</span>}
              </div>
            )}

            {/* Model/description */}
            <div className="form-group">
              <label className="form-label">Brand / Model / Colour <span style={{ color: "var(--text-muted)", fontWeight: 400 }}>(optional)</span></label>
              <input className="form-input" placeholder="e.g. Samsung, black, 15-inch…" value={modelDesc}
                onChange={(e) => setModelDesc(e.target.value)} maxLength={256} />
            </div>

            {/* Block + Room */}
            <div className="form-grid-2">
              <div className="form-group">
                <label className="form-label">Block <span className="required">*</span></label>
                <select className="form-select" value={block} onChange={(e) => handleBlockChange(e.target.value)} required>
                  <option value="">Select block…</option>
                  {BLOCKS.map((b) => <option key={b} value={b}>{b}</option>)}
                </select>
                {errors.block && <span className="form-error">{errors.block}</span>}
              </div>

              {showRoomDropdown && (
                <div className="form-group">
                  <label className="form-label">Room</label>
                  <select className="form-select" value={roomOption} onChange={(e) => setRoomOption(e.target.value)}>
                    <option value="">Select room…</option>
                    <option value="None">None / Open area</option>
                    {seededRooms.map((r) => <option key={r} value={r}>{r}</option>)}
                    <option value="manual">Other (type manually)</option>
                  </select>
                </div>
              )}
            </div>

            {block === "Others" && (
              <div className="form-group">
                <label className="form-label">Block Name <span className="required">*</span></label>
                <input className="form-input" placeholder="e.g. Canteen, Girls Hostel…" value={customBlock}
                  onChange={(e) => setCustomBlock(e.target.value)} maxLength={64} required />
                {errors.customBlock && <span className="form-error">{errors.customBlock}</span>}
              </div>
            )}

            {roomOption === "manual" && (
              <div className="form-group">
                <label className="form-label">Room Number / Description</label>
                <input className="form-input" placeholder="e.g. Lab 301, Canteen…" value={manualRoom}
                  onChange={(e) => setManualRoom(e.target.value)} maxLength={64} />
              </div>
            )}

            {/* Date + Time */}
            <div className="form-grid-2">
              <div className="form-group">
                <label className="form-label">Date {type === "lost" ? "Lost" : "Found"} <span className="required">*</span></label>
                <input type="date" className="form-input" value={dateOccurred}
                  onChange={(e) => setDateOccurred(e.target.value)}
                  max={getLocalTodayISO()} required />
                {errors.date && <span className="form-error">{errors.date}</span>}
              </div>

              <div className="form-group">
                <label className="form-label">Approximate Time <span className="required">*</span></label>
                <select className="form-select" value={timeOccurred} onChange={(e) => setTimeOccurred(e.target.value)} required>
                  <option value="">Select time…</option>
                  {TIME_OPTIONS.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
                {errors.time && <span className="form-error">{errors.time}</span>}
              </div>
            </div>

            {/* Contact */}
            <div className="form-group">
              <label className="form-label">Your Contact Number <span className="required">*</span></label>
              <input className="form-input" type="tel" placeholder="10-digit mobile number" value={contact}
                onChange={(e) => setContact(e.target.value.replace(/\D/g, ""))} maxLength={10} required />
              <span className="form-hint">⚠️ This will be publicly visible so others can reach you.</span>
              {errors.contact && <span className="form-error">{errors.contact}</span>}
            </div>

            {/* Description */}
            <div className="form-group">
              <label className="form-label">Additional Description <span style={{ color: "var(--text-muted)", fontWeight: 400 }}>(optional)</span></label>
              <textarea className="form-textarea" placeholder="Any extra details that help identify the item…"
                value={description} onChange={(e) => setDescription(e.target.value)} rows={3} maxLength={1000} />
            </div>

            {/* Image upload */}
            <div className="form-group">
              <label className="form-label">Photo <span style={{ color: "var(--text-muted)", fontWeight: 400 }}>(optional, max 5 MB)</span></label>
              {imagePreview ? (
                <div className="image-upload-preview">
                  <img src={imagePreview} alt="Preview" />
                  <button type="button" className="remove-image" onClick={() => { setImageFile(null); setImagePreview(null); }}
                    aria-label="Remove image">✕</button>
                </div>
              ) : (
                <div className="image-upload-area">
                  <input type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif" onChange={handleImageChange} aria-label="Upload photo" />
                  <div style={{ fontSize: "2rem", marginBottom: 8 }}>📷</div>
                  <div style={{ fontSize: "0.9rem", color: "var(--text-secondary)", fontWeight: 500 }}>Click or drag to upload a photo</div>
                  <div style={{ fontSize: "0.78rem", color: "var(--text-muted)", marginTop: 4 }}>JPG, PNG, WEBP, HEIC — max 5 MB</div>
                </div>
              )}
              {errors.image && <span className="form-error">{errors.image}</span>}
            </div>

            {submitError && (
              <div style={{ background: "#FEF2F2", border: "1px solid #FECACA", borderRadius: "var(--radius-sm)", padding: "12px 16px", marginBottom: 16 }}>
                <p className="form-error" style={{ margin: 0 }}>⚠️ {submitError}</p>
              </div>
            )}

            <button type="submit" className="btn btn-teal btn-full btn-lg" disabled={submitting}>
              {submitting ? "⏳ Submitting…" : `📤 Submit ${type === "lost" ? "Lost" : "Found"} Report`}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
