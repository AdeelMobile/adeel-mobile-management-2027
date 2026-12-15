import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: [],
      manifest: {
        name: "Adeel Mobile Management 2027",
        short_name: "Adeel Mobile",
        description: "Sale, POS and Settings management",
        theme_color: "#FDFCF8",
        background_color: "#FDFCF8",
        display: "standalone",
        start_url: "/",
        icons: []
      }
    })
  ]
});
