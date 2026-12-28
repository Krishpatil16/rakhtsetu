import React from "react";
import { motion } from "framer-motion";

export const BloodDrop: React.FC<{
  group: string;
  size?: number;
  highlight?: boolean;
  /** Subtle idle breathing pulse (default true on hero/active badges). */
  pulse?: boolean;
  /** Energetic celebratory pop when a match is found or request succeeds. */
  celebrate?: boolean;
}> = ({ group, size = 54, highlight = true, pulse = false, celebrate = false }) => {
  const fill = highlight ? "var(--brand)" : "var(--brand-soft)";
  const text = highlight ? "var(--on-brand)" : "var(--brand)";
  return (
    <motion.div
      className={pulse && !celebrate ? "blood-drop-idle" : undefined}
      animate={
        celebrate
          ? { scale: [1, 1.18, 0.94, 1.08, 1], rotate: [0, -6, 6, -3, 0] }
          : undefined
      }
      transition={celebrate ? { duration: 0.55, ease: [0.22, 1, 0.36, 1] } : undefined}
      whileHover={{ scale: 1.06 }}
      style={{
        position: "relative",
        width: size,
        height: size,
        flexShrink: 0,
        display: "grid",
        placeItems: "center",
      }}
    >
      <svg viewBox="0 0 100 100" width={size} height={size}>
        <path
          d="M50 4 C50 4 94 48 92 64 C90 86 72 97 50 97 C28 97 10 86 8 64 C6 48 50 4 50 4 Z"
          fill={fill}
        />
      </svg>
      <span
        style={{
          position: "absolute",
          top: "40%",
          color: text,
          fontWeight: 800,
          fontSize: size * 0.27,
          lineHeight: 1,
          letterSpacing: "-0.02em",
        }}
      >
        {group || "?"}
      </span>
    </motion.div>
  );
};
