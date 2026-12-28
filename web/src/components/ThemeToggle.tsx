import React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Moon, Sun } from "lucide-react";

export type ThemeMode = "light" | "dark";

interface Props {
  theme: ThemeMode;
  onToggle: () => void;
  compact?: boolean;
}

export const ThemeToggle: React.FC<Props> = ({ theme, onToggle, compact = false }) => {
  const isDark = theme === "dark";
  return (
    <motion.button
      className="theme-toggle"
      onClick={onToggle}
      whileTap={{ scale: 0.94 }}
      title={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
      aria-label={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
      style={compact ? { padding: "6px 10px" } : undefined}
    >
      <span style={{ display: "inline-grid", placeItems: "center", width: 16, height: 16 }}>
        <AnimatePresence mode="wait" initial={false}>
          {isDark ? (
            <motion.span
              key="sun"
              initial={{ opacity: 0, rotate: -70, scale: 0.6 }}
              animate={{ opacity: 1, rotate: 0, scale: 1 }}
              exit={{ opacity: 0, rotate: 70, scale: 0.6 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
              style={{ display: "inline-flex" }}
            >
              <Sun size={16} style={{ color: "#fbbf24" }} />
            </motion.span>
          ) : (
            <motion.span
              key="moon"
              initial={{ opacity: 0, rotate: 70, scale: 0.6 }}
              animate={{ opacity: 1, rotate: 0, scale: 1 }}
              exit={{ opacity: 0, rotate: -70, scale: 0.6 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
              style={{ display: "inline-flex" }}
            >
              <Moon size={16} style={{ color: "var(--brand)" }} />
            </motion.span>
          )}
        </AnimatePresence>
      </span>
      {!compact && <span>{isDark ? "Light" : "Dark"}</span>}
    </motion.button>
  );
};
