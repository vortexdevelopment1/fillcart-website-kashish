import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const devAuthTarget = process.env.DEV_AUTH_TARGET || "http://127.0.0.1:4000";
const devApiTarget = process.env.DEV_API_TARGET || "http://127.0.0.1:4000";

function stripOriginHeader(proxy) {
  proxy.on("proxyReq", (proxyReq) => {
    proxyReq.removeHeader("origin");
  });
}

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: "127.0.0.1",
    port: 5173,
    strictPort: true,
    proxy: {
      "/api/v1/auth": {
        target: devAuthTarget,
        changeOrigin: true,
        configure: stripOriginHeader,
      },
      "/api/v1": {
        target: devApiTarget,
        changeOrigin: true,
        configure: stripOriginHeader,
      },
    },
  },
});
