import axios from "axios";

const BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000";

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

