# Services Directory Architecture & HTTP Clients

This directory houses the networking and domain service clients for the customer website application (`apps/website/frontend`).

---

## HTTP Clients Overview

| Client | Target Service | Default URL | Purpose & Scope |
| :--- | :--- | :--- | :--- |
| **`apiClient.js`** | **Customer Website Storefront API** | `http://127.0.0.1:4000/api/v1/website` | **PRIMARY API CLIENT.** Use this for all storefront domain requests (catalog, categories, stores, search, cart, checkout, orders, addresses, payments). Automatically attaches in-memory Central Auth Bearer token, unwraps `{ success, data }` envelopes, formats errors with `{ code, message, status }`, and coordinates single rolling 401 refresh retries. |
| **`authClient.js`** | **Central Auth Service** | `http://127.0.0.1:4000/api/v1` | **IDENTITY & CREDENTIAL CLIENT.** Communicates with Central Auth for customer authentication: `login`, `register`, `logout`, `refresh`, and phone OTP. Manages the in-memory access token (never written to persistent storage) and coordinates cross-tab Web Lock token rotations. |
| **`api.js`** | Legacy Port 4000 Client | `http://localhost:4000/api` | **DEPRECATED.** Legacy client targeting Central Auth's port 4000 directly. Retained temporarily for backwards compatibility with profile/orders pages until they are migrated to `apiClient.js` in phases F1–F5. Do not use for new code. |
| **`config.js`** | Environment Config | N/A | Single source of truth for `AUTH_URL` and `API_URL` environment variables with default fallbacks to loopback `127.0.0.1` (never `localhost`). |

---

## Best Practices
1. **New API Calls:** Always use `apiClient.get()`, `apiClient.post()`, etc.
2. **Authentication State:** Use `useAuth()` from `src/lib/context/AuthContext.jsx` which delegates directly to `authClient.js`.
3. **Loopback Consistency:** Always use `127.0.0.1` rather than `localhost` to ensure browser cookie jars and CORS origins match across ports 4000 and 5173.
