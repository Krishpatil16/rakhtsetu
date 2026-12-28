import React from "react";
import { motion, Variants } from "framer-motion";

/** Shared snappy, refined motion curve matching modern native apps (180–300ms). */
export const EASE_OUT = [0.22, 1, 0.36, 1] as const;

export const pageVariants: Variants = {
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.26, ease: EASE_OUT } },
  exit: { opacity: 0, y: -8, transition: { duration: 0.16, ease: EASE_OUT } },
};

export const modalBackdropVariants: Variants = {
  initial: { opacity: 0 },
  animate: { opacity: 1, transition: { duration: 0.18, ease: "easeOut" } },
  exit: { opacity: 0, transition: { duration: 0.15, ease: "easeIn" } },
};

export const modalPanelVariants: Variants = {
  initial: { opacity: 0, scale: 0.96, y: 16 },
  animate: { opacity: 1, scale: 1, y: 0, transition: { duration: 0.24, ease: EASE_OUT } },
  exit: { opacity: 0, scale: 0.97, y: 10, transition: { duration: 0.16, ease: "easeIn" } },
};

export const listContainerVariants: Variants = {
  initial: {},
  animate: { transition: { staggerChildren: 0.045, delayChildren: 0.02 } },
};

export const listItemVariants: Variants = {
  initial: { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.22, ease: EASE_OUT } },
  exit: { opacity: 0, scale: 0.97, transition: { duration: 0.15, ease: "easeIn" } },
};

export const toastVariants: Variants = {
  initial: { opacity: 0, y: 20, scale: 0.96 },
  animate: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.22, ease: EASE_OUT } },
  exit: { opacity: 0, y: 14, scale: 0.97, transition: { duration: 0.16, ease: "easeIn" } },
};

export const PageTransition: React.FC<{ children: React.ReactNode; routeKey: string; className?: string }> = ({
  children,
  routeKey,
  className,
}) => (
  <motion.div
    key={routeKey}
    className={className}
    variants={pageVariants}
    initial="initial"
    animate="animate"
    exit="exit"
  >
    {children}
  </motion.div>
);

export const ModalShell: React.FC<{
  onClose: () => void;
  maxWidth?: number;
  className?: string;
  children: React.ReactNode;
}> = ({ onClose, maxWidth, className = "modal stack", children }) => (
  <motion.div
    className="modal-backdrop"
    onClick={onClose}
    variants={modalBackdropVariants}
    initial="initial"
    animate="animate"
    exit="exit"
  >
    <motion.div
      className={className}
      style={maxWidth ? { maxWidth } : undefined}
      onClick={(e) => e.stopPropagation()}
      variants={modalPanelVariants}
      initial="initial"
      animate="animate"
      exit="exit"
    >
      {children}
    </motion.div>
  </motion.div>
);

export const CardSkeleton: React.FC<{ lines?: number }> = ({ lines = 2 }) => (
  <div className="card stack-sm" aria-hidden="true">
    <div className="row">
      <div className="skeleton" style={{ width: 48, height: 48, borderRadius: "50%", flexShrink: 0 }} />
      <div className="flex-1 stack-xs">
        <div className="skeleton" style={{ width: "55%", height: 14 }} />
        {Array.from({ length: lines }).map((_, idx) => (
          <div key={idx} className="skeleton" style={{ width: idx === lines - 1 ? "40%" : "78%", height: 11 }} />
        ))}
      </div>
    </div>
    <div className="skeleton" style={{ width: "100%", height: 34, borderRadius: 10 }} />
  </div>
);

export const FullPageSkeleton: React.FC = () => (
  <div className="container stack" style={{ paddingTop: 28 }} aria-label="Loading">
    <div className="row-between">
      <div className="stack-xs" style={{ width: "50%" }}>
        <div className="skeleton" style={{ height: 28, width: "70%" }} />
        <div className="skeleton" style={{ height: 14, width: "45%" }} />
      </div>
      <div className="skeleton" style={{ height: 38, width: 88, borderRadius: 999 }} />
    </div>
    <div className="skeleton" style={{ height: 52, width: "100%", borderRadius: 14 }} />
    <CardSkeleton lines={2} />
    <CardSkeleton lines={2} />
    <CardSkeleton lines={1} />
  </div>
);
