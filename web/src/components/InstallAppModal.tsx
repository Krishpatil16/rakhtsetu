import React, { useState } from "react";
import { Download, Smartphone, Sparkles, X } from "lucide-react";
import { ModalShell } from "./Motion";
import { BloodDrop } from "./BloodDrop";

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

interface Props {
  appTitle: string;
  apkDownloadUrl?: string;
  installPrompt: BeforeInstallPromptEvent | null;
  onInstallPwa: () => Promise<boolean>;
  onClose: (dontShowAgain: boolean) => void;
}

export const InstallAppModal: React.FC<Props> = ({
  appTitle,
  apkDownloadUrl,
  installPrompt,
  onInstallPwa,
  onClose,
}) => {
  const [dontShow, setDontShow] = useState(false);
  const [installing, setInstalling] = useState(false);
  const hasApk = Boolean(apkDownloadUrl && apkDownloadUrl.trim().startsWith("http"));
  const isIos =
    typeof navigator !== "undefined" && /iphone|ipad|ipod/i.test(navigator.userAgent);

  const handlePwaClick = async () => {
    setInstalling(true);
    try {
      const accepted = await onInstallPwa();
      if (accepted) onClose(true);
    } finally {
      setInstalling(false);
    }
  };

  return (
    <ModalShell onClose={() => onClose(dontShow)} maxWidth={440}>
      <div className="row-between">
        <div className="row" style={{ gap: 10 }}>
          <BloodDrop group="+" size={42} pulse celebrate />
          <div>
            <span className="badge badge-safe">
              <Sparkles size={11} /> Quick Access
            </span>
            <h2 style={{ fontSize: 21, marginTop: 2 }}>Install {appTitle || "Rakhtsetu"} App</h2>
          </div>
        </div>
        <button className="btn-icon" onClick={() => onClose(dontShow)} aria-label="Close">
          <X size={20} />
        </button>
      </div>

      <p className="text-sm text-muted" style={{ lineHeight: 1.55 }}>
        Baar-baar link kholne ki zaroorat nahi! {appTitle || "Rakhtsetu"} ko seedha apne phone ki
        home screen par install karein aur emergency alerts turant paayein.
      </p>

      <div className="stack-sm">
        {installPrompt && (
          <button
            className="btn btn-brand btn-lg btn-full"
            disabled={installing}
            onClick={handlePwaClick}
          >
            <Smartphone size={18} />
            {installing ? "Installing..." : "Install App (1-Tap, Free)"}
          </button>
        )}

        {hasApk && (
          <a
            className={`btn btn-lg btn-full ${installPrompt ? "btn-safe" : "btn-brand"}`}
            href={apkDownloadUrl!.trim()}
            target="_blank"
            rel="noreferrer"
            onClick={() => onClose(dontShow)}
          >
            <Download size={18} /> Download Android APK
          </a>
        )}

        {!installPrompt && !hasApk && (
          <div className="banner banner-safe stack-xs" style={{ flexDirection: "column", alignItems: "flex-start" }}>
            <div className="row fw-bold text-sm" style={{ gap: 6 }}>
              <Smartphone size={16} /> Add to Home Screen
            </div>
            <p className="text-xs text-muted" style={{ lineHeight: 1.5 }}>
              {isIos
                ? "Safari me Share button (↑) dabao → 'Add to Home Screen' select karein."
                : "Browser menu (⋮) kholo → 'Install app' ya 'Add to Home screen' dabao — bina APK file size limit ke app icon ban jayega!"}
            </p>
          </div>
        )}

        {hasApk && (
          <p className="text-xs text-muted" style={{ textAlign: "center" }}>
            APK install karte waqt Android ek baar "Allow from this source" pooch sakta hai.
          </p>
        )}
      </div>

      <div className="row-between" style={{ paddingTop: 6, borderTop: "1px solid var(--outline)" }}>
        <label className="row text-xs text-muted" style={{ gap: 7, cursor: "pointer" }}>
          <input
            type="checkbox"
            className="checkbox"
            checked={dontShow}
            onChange={(e) => setDontShow(e.target.checked)}
          />
          Dobara mat dikhana
        </label>
        <button className="btn btn-ghost btn-sm" onClick={() => onClose(dontShow)}>
          Maybe later
        </button>
      </div>
    </ModalShell>
  );
};
