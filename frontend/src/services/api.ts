import axios from "axios";

function resolveApiBase(): string {
  const raw = (import.meta.env.VITE_API_URL || "").trim().replace(/\/+$/, "");
  if (!raw) return "/api/v1";
  return raw.endsWith("/api/v1") ? raw : `${raw}/api/v1`;
}

export const API_BASE = resolveApiBase();

export const api = axios.create({
  baseURL: API_BASE,
  timeout: 15000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("kisanslot_access_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

let isRefreshing = false;
let refreshSubscribers: ((token: string) => void)[] = [];

function onRefreshed(token: string) {
  refreshSubscribers.forEach((cb) => cb(token));
  refreshSubscribers = [];
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    if (
      error.response?.status === 401 &&
      !original?._retry &&
      !original?.url?.includes("/auth/login") &&
      !original?.url?.includes("/auth/refresh")
    ) {
      const refreshToken = localStorage.getItem("kisanslot_refresh_token");
      if (!refreshToken) {
        return Promise.reject(error);
      }

      if (isRefreshing) {
        return new Promise((resolve) => {
          refreshSubscribers.push((newToken: string) => {
            original.headers.Authorization = `Bearer ${newToken}`;
            resolve(api(original));
          });
        });
      }

      original._retry = true;
      isRefreshing = true;
      try {
        const res = await axios.post(`${API_BASE}/auth/refresh`, {
          refresh_token: refreshToken,
        });
        const { access_token, refresh_token } = res.data;
        localStorage.setItem("kisanslot_access_token", access_token);
        localStorage.setItem("kisanslot_refresh_token", refresh_token);
        onRefreshed(access_token);
        original.headers.Authorization = `Bearer ${access_token}`;
        return api(original);
      } catch (refreshErr) {
        localStorage.removeItem("kisanslot_access_token");
        localStorage.removeItem("kisanslot_refresh_token");
        window.dispatchEvent(new Event("kisanslot:session-expired"));
        return Promise.reject(refreshErr);
      } finally {
        isRefreshing = false;
      }
    }
    return Promise.reject(error);
  }
);

export function getErrorMessage(err: unknown, fallback = "An unexpected error occurred"): string {
  if (axios.isAxiosError(err)) {
    const detail = err.response?.data?.detail;
    if (typeof detail === "string") return detail;
    if (Array.isArray(detail)) {
      return detail.map((d) => d.msg || JSON.stringify(d)).join("; ");
    }
    if (err.response?.status === 404) {
      return `Backend API not reachable at ${API_BASE} (404). Start the FastAPI server or configure VITE_API_URL / proxy.`;
    }
    if (err.response && err.response.status >= 500) {
      return `Backend server unavailable or returned ${err.response.status} at ${API_BASE}. Make sure the FastAPI server is running on port 8000.`;
    }
    if (!err.response) {
      return `Network Error: Cannot reach API (${API_BASE}). Verify backend URL, CORS, or Vercel Deployment Protection.`;
    }
    return err.message || fallback;
  }
  if (err instanceof Error) return err.message;
  return fallback;
}






