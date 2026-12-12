"use client";
import { useTheme } from "next-themes";

export default function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  return (
    <button
      type="button"
      aria-label="Switch between light and night mode"
      onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
      className="relative flex h-8 w-16 shrink-0 items-center justify-between rounded-full border border-light-outline-variant bg-light-surface-container-lowest px-2 text-sm"
    >
      <span aria-hidden="true">☀️</span>
      <span aria-hidden="true">🌙</span>
      <span className="absolute left-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-light-primary text-xs transition-transform duration-300 dark:translate-x-8">
        <span className="dark:hidden">☀️</span>
        <span className="hidden dark:inline">🌙</span>
      </span>
    </button>
  );
}
