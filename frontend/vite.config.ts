import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LOCAL_HOSTNAMES = new Set(["localhost", "127.0.0.1", "[::1]"]);

function normalizeUrl(url: string): string {
  return url.replace(/\/+$/, "");
}

export default defineConfig(({ mode }) => {
  const envDir = path.resolve(__dirname, "../backend");
  const env = loadEnv(mode, envDir, "");
  const rawBackendUrl = env.VITE_BACKEND_URL?.trim() ?? "";
  const forceDirect =
    (env.VITE_DEV_FORCE_DIRECT_BACKEND ?? "").trim().toLowerCase() === "true";

  let backendProxyTarget = "http://localhost:8080";
  if (rawBackendUrl.length > 0) {
    backendProxyTarget = normalizeUrl(rawBackendUrl);
    if (!forceDirect) {
      try {
        const hostname = new URL(rawBackendUrl).hostname;
        if (LOCAL_HOSTNAMES.has(hostname)) {
          backendProxyTarget = "http://localhost:8080";
        }
      } catch {
        // Leave the normalized URL as-is when parsing fails.
      }
    }
  }

  return {
    envDir,
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src")
      }
    },
    server: {
      host: true,
      port: 5173,
      open: true,
      allowedHosts: [
        ".coder.scss.tcd.ie" 
      ],
      watch: {
        usePolling: true,
        interval: 500
      },
      proxy: {
        "/api": {
          target: backendProxyTarget,
          changeOrigin: true
        }
      }
    },
    test: {
      environment: "node"
    }
  };
});
