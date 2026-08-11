/*
 *   Copyright (c) 2026 妙码学院 @Heyi
 *   All rights reserved.
 *   妙码学院官方出品，作者 @Heyi，项目实战体验学习课源码，供学员学习使用，可用作练习，可用作美化简历，不可开源。
 */

import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "src"),
      "@miaoma/contracts": path.resolve(
        import.meta.dirname,
        "../../packages/contracts/src/index.ts"
      ),
      "@miaoma/ui/button": path.resolve(
        import.meta.dirname,
        "../../packages/ui/src/components/ui/button.tsx"
      ),
      "@miaoma/ui/card": path.resolve(
        import.meta.dirname,
        "../../packages/ui/src/components/ui/card.tsx"
      ),
      "@miaoma/ui/input": path.resolve(
        import.meta.dirname,
        "../../packages/ui/src/components/ui/input.tsx"
      ),
      "@miaoma/ui/textarea": path.resolve(
        import.meta.dirname,
        "../../packages/ui/src/components/ui/textarea.tsx"
      ),
      "@miaoma/ui/badge": path.resolve(
        import.meta.dirname,
        "../../packages/ui/src/components/ui/badge.tsx"
      ),
      "@miaoma/ui/dialog": path.resolve(
        import.meta.dirname,
        "../../packages/ui/src/components/ui/dialog.tsx"
      ),
      "@miaoma/ui/label": path.resolve(
        import.meta.dirname,
        "../../packages/ui/src/components/ui/label.tsx"
      ),
      "@miaoma/ui/scroll-area": path.resolve(
        import.meta.dirname,
        "../../packages/ui/src/components/ui/scroll-area.tsx"
      ),
      "@miaoma/ui/select": path.resolve(
        import.meta.dirname,
        "../../packages/ui/src/components/ui/select.tsx"
      ),
      "@miaoma/ui/separator": path.resolve(
        import.meta.dirname,
        "../../packages/ui/src/components/ui/separator.tsx"
      ),
      "@miaoma/ui/slider": path.resolve(
        import.meta.dirname,
        "../../packages/ui/src/components/ui/slider.tsx"
      ),
      "@miaoma/ui/switch": path.resolve(
        import.meta.dirname,
        "../../packages/ui/src/components/ui/switch.tsx"
      ),
      "@miaoma/ui/table": path.resolve(
        import.meta.dirname,
        "../../packages/ui/src/components/ui/table.tsx"
      ),
      "@miaoma/ui/utils": path.resolve(
        import.meta.dirname,
        "../../packages/ui/src/lib/utils.ts"
      )
    }
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"]
  },
  server: {
    proxy: {
      "/api": "http://localhost:3001"
    }
  }
});
