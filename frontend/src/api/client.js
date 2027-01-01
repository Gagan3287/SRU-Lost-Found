import axios from "axios";

const envBaseUrl = import.meta.env.VITE_API_BASE_URL;
if (!envBaseUrl && import.meta.env.PROD) {
  console.warn(
    "[SRU Lost & Found] VITE_API_BASE_URL is not set in this production build; falling back to http://localhost:8000."
  );
}
const BASE_URL = envBaseUrl || "http://localhost:8000";

export function isAdminTokenValid(token) {
  if (!token || typeof token !== "string") return false;
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return false;
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
    const payload = JSON.parse(atob(padded));
    if (!payload?.exp) return false;
    return payload.exp * 1000 > Date.now();
  } catch {
    return false;
  }
}

const client = axios.create({
  baseURL: BASE_URL,
  timeout: 15000,
});

// Response interceptor to handle 401 on protected admin routes
client.interceptors.response.use(
  (response) => response,
  (error) => {
    const isAdminEndpoint = error.config?.url?.includes("/admin/");
    const isLoginEndpoint = error.config?.url?.includes("/admin/login");

    if (error.response?.status === 401 && isAdminEndpoint && !isLoginEndpoint) {
      sessionStorage.removeItem("admin_token");
      if (!window.location.pathname.includes("/admin/login")) {
        window.location.href = "/admin/login?expired=true";
      }
    }
    return Promise.reject(error);
  }
);

// Helper to construct auth headers
const authHeader = (token) => ({
  headers: { Authorization: `Bearer ${token}` },
});

// ─── Items ────────────────────────────────────────────────────────────────────

export const fetchItems = (params) =>
  client.get("/items", { params }).then((r) => r.data);

export const fetchItem = (id) =>
  client.get(`/items/${id}`).then((r) => r.data);

export const createItem = (formData) =>
  client.post("/items", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  }).then((r) => r.data);

export const resolveItem = (id, payload) =>
  client.patch(`/items/${id}/resolve`, payload).then((r) => r.data);

// ─── Stats ────────────────────────────────────────────────────────────────────

export const fetchStats = () =>
  client.get("/stats", { headers: { "Cache-Control": "no-store" } }).then((r) => r.data);

export const recordVisit = () =>
  client.post("/stats/visit").then((r) => r.data);

// ─── Reports ─────────────────────────────────────────────────────────────────

export const createReport = (payload) =>
  client.post("/reports", payload).then((r) => r.data);

// ─── Admin Moderation ────────────────────────────────────────────────────────

export const adminLogin = (username, password) =>
  client.post("/admin/login", { username, password }).then((r) => r.data);

export const fetchAdminItems = (token, params) =>
  client.get("/admin/items", { ...authHeader(token), params }).then((r) => r.data);

export const deleteAdminItem = (token, id) =>
  client.delete(`/admin/items/${id}`, authHeader(token)).then((r) => r.data);

export const fetchAdminReports = (token, params) =>
  client.get("/admin/reports", { ...authHeader(token), params }).then((r) => r.data);

export const deleteAdminReport = (token, id) =>
  client.delete(`/admin/reports/${id}`, authHeader(token)).then((r) => r.data);

export const fetchAdminReturnedItems = (token, params) =>
  client.get("/admin/returned-items", { ...authHeader(token), params }).then((r) => r.data);

export const deleteAdminReturnedItem = (token, id) =>
  client.delete(`/admin/returned-items/${id}`, authHeader(token)).then((r) => r.data);

export const exportAdminItemsCsv = (token, params) =>
  client
    .get("/admin/items/export", { ...authHeader(token), params, responseType: "blob" })
    .then((r) => r.data);

