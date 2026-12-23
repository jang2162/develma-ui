import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Tailwind 가 없다 — `styles.css` 는 미리 컴파일돼 있다.
export default defineConfig({ plugins: [react()] });
