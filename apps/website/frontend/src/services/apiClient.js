import axios from "axios";
import authClient, { getAccessToken, clearAccessToken, canAttemptSilentRefresh } from "./authClient.js";
import { API_URL } from "./config.js";

// Canonical Customer Website API URL (Default: http://127.0.0.1:4000/api/v1/website)
const API_BASE_URL = API_URL;

const http = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
});

// Normalize request URLs so that paths starting with /api/v1 do not duplicate baseURL
http.interceptors.request.use((config) => {
  if (config.url && config.url.startsWith("/api/v1/")) {
    config.url = config.url.replace(/^\/api\/v1/, "");
  }
  return config;
});

// Attach Authorization header using in-memory Central Auth access token
http.interceptors.request.use(
  (config) => {
    const token = getAccessToken();
    if (token && !config.headers.Authorization) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

let onUnauthorizedCallback = null;

export const setOnUnauthorized = (cb) => {
  onUnauthorizedCallback = cb;
};

function notifyUnauthorized(err) {
  clearAccessToken();
  if (typeof onUnauthorizedCallback === "function") {
    try {
      onUnauthorizedCallback(err);
    } catch (e) {
      console.warn("Unauthorized callback error:", e);
    }
  }
}

// Response interceptor: unwraps { success, data } -> data, extracts error { code, message }, and handles 401 retry
http.interceptors.response.use(
  (response) => {
    // If backend response matches { success: true, data: ... }, unwrap and return data
    if (response.data && typeof response.data === "object" && "success" in response.data) {
      if (response.data.success) {
        if (response.data.data !== undefined) {
          const extraKeys = Object.keys(response.data).filter(
            (k) => k !== "success" && k !== "data" && k !== "error"
          );
          if (extraKeys.length > 0 && typeof response.data.data === "object" && response.data.data !== null) {
            extraKeys.forEach((k) => {
              try {
                response.data.data[k] = response.data[k];
              } catch (_) {}
            });
          }
          return response.data.data;
        }
        return response.data;
      }
      // If backend explicitly returned { success: false, error: ... } with 200 OK
      const err = new Error(response.data.error?.message || "Request failed");
      err.code = response.data.error?.code || "OPERATION_FAILED";
      err.status = response.status || 200;
      err.raw = response.data;
      throw err;
    }
    return response.data;
  },
  async (error) => {
    const originalRequest = error.config;

    // 401 Unauthorized handling: try single rolling refresh, retry once, then notify logged-out state
    if (
      error.response &&
      error.response.status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      (getAccessToken() || canAttemptSilentRefresh())
    ) {
      originalRequest._retry = true;
      try {
        const refreshedToken = await authClient.refreshAccessToken();
        if (refreshedToken) {
          originalRequest.headers.Authorization = `Bearer ${refreshedToken}`;
          return http(originalRequest);
        }
      } catch (refreshErr) {
        notifyUnauthorized(refreshErr);
        return Promise.reject(formatApiError(refreshErr));
      }
    }

    if (error.response && error.response.status === 401) {
      notifyUnauthorized(error);
    }

    return Promise.reject(formatApiError(error));
  }
);

export function formatApiError(err) {
  const backendError = err?.response?.data?.error;
  const message =
    backendError?.message ||
    err?.response?.data?.message ||
    (typeof err?.response?.data === "string" ? err.response.data : null) ||
    err?.message ||
    "An unexpected error occurred.";

  const code = backendError?.code || (err?.response ? `HTTP_${err.response.status}` : "NETWORK_ERROR");
  const status = err?.response?.status || err?.status || 500;

  const errorObj = new Error(message);
  errorObj.code = code;
  errorObj.status = status;
  errorObj.raw = err?.response?.data || err?.raw;
  return errorObj;
}

export const apiClient = {
  get: (url, config) => http.get(url, config),
  post: (url, data, config) => http.post(url, data, config),
  patch: (url, data, config) => http.patch(url, data, config),
  put: (url, data, config) => http.put(url, data, config),
  delete: (url, config) => http.delete(url, config),
  raw: http,
  setOnUnauthorized,
};

export { API_BASE_URL };
export default apiClient;
