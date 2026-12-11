# Fillcart Website Frontend

## Development

```bash
npm run dev
```

## LAN testing (team member)

Team members on the same Wi-Fi / LAN can test the full website using a single URL (`http://<LAN-IP>:5173`) without CORS issues or opening backend ports:

1. Copy `.env.lan.example` to `.env.local` in `apps/website/frontend/`:
   ```bash
   cp .env.lan.example .env.local
   ```
2. Keep the unified `apps/backend` server (`4000`) running on `127.0.0.1` as usual.
3. Start the frontend with `--host 0.0.0.0` (only port `5173` needs to be allowed in Windows Firewall):
   ```bash
   npm run dev -- --host 0.0.0.0
   ```
4. On the other device, open `http://<laptop-LAN-IP>:5173`. Vite proxies `/api/v1/auth` and `/api/v1` (including `/api/v1/website`) to `127.0.0.1:4000`.

### Known limitations on HTTP LAN

- `__Host-` refresh cookies require HTTPS and are not set over plain `http://<LAN-IP>:5173`.
- Login works via the `sessionStorage` refresh-token fallback, but a full page reload or new tab may occasionally lose the session (in deployed HTTPS environments, `__Host-` cookies work normally).
