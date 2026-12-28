import React, { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { Award, Download, ShieldCheck, X } from "lucide-react";
import { componentShort, DonationRecord, UserProfile } from "../lib/types";
import { formatShortDate } from "../lib/bloodEngine";
import { ModalShell } from "./Motion";

const RARE_GROUPS = new Set(["O-", "AB-", "A-", "B-"]);

export function computeDonorBadges(profile: UserProfile, donationsCount: number): { label: string; color: string }[] {
  const badges: { label: string; color: string }[] = [];
  if (donationsCount >= 1) badges.push({ label: "First Lifesaver", color: "#0f766e" });
  if (donationsCount >= 3) badges.push({ label: "3× Donor Club", color: "#8e1b2e" });
  if (donationsCount >= 5) badges.push({ label: "5× Hero", color: "#c2540a" });
  if (donationsCount >= 10) badges.push({ label: "10× Legend", color: "#7c3aed" });
  if (profile.bloodGroup && RARE_GROUPS.has(profile.bloodGroup)) {
    badges.push({ label: "Rare Group Guardian", color: "#be123c" });
  }
  if (profile.verified) badges.push({ label: "Verified Member", color: "#0369a1" });
  if (badges.length === 0) badges.push({ label: "Registered Member", color: "#64748b" });
  return badges;
}

export async function downloadDonationCertificate(profile: UserProfile, donation: DonationRecord) {
  const W = 1200;
  const H = 850;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  // Warm cream parchment background
  ctx.fillStyle = "#FFFDF9";
  ctx.fillRect(0, 0, W, H);

  // Double ornate borders
  ctx.strokeStyle = "#8E1B2E";
  ctx.lineWidth = 14;
  ctx.strokeRect(32, 32, W - 64, H - 64);
  ctx.strokeStyle = "#C9A24B";
  ctx.lineWidth = 4;
  ctx.strokeRect(52, 52, W - 104, H - 104);

  // Header
  ctx.textAlign = "center";
  ctx.fillStyle = "#8E1B2E";
  ctx.font = "800 32px 'Outfit', 'Segoe UI', sans-serif";
  ctx.fillText("RAKHTSETU INDIA", W / 2, 134);
  ctx.fillStyle = "#C9A24B";
  ctx.font = "600 18px 'Plus Jakarta Sans', 'Segoe UI', sans-serif";
  ctx.fillText("EK CONNECTION, KISI KI NAYI ZINDAGI", W / 2, 166);

  ctx.fillStyle = "#18161C";
  ctx.font = "800 58px 'Outfit', 'Segoe UI', sans-serif";
  ctx.fillText("Certificate of Appreciation", W / 2, 258);

  ctx.fillStyle = "#5D5964";
  ctx.font = "500 24px 'Plus Jakarta Sans', 'Segoe UI', sans-serif";
  ctx.fillText("This certificate is proudly presented to", W / 2, 326);

  ctx.fillStyle = "#8E1B2E";
  ctx.font = "800 54px 'Outfit', 'Segoe UI', sans-serif";
  ctx.fillText((profile.displayName || "Valued Donor").slice(0, 36), W / 2, 404);

  // Underline
  ctx.strokeStyle = "#C9A24B";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(260, 424);
  ctx.lineTo(W - 260, 424);
  ctx.stroke();

  ctx.fillStyle = "#2F2B35";
  ctx.font = "500 25px 'Plus Jakarta Sans', 'Segoe UI', sans-serif";
  ctx.fillText(
    `for generously donating ${donation.units} unit${donation.units > 1 ? "s" : ""} of ${donation.bloodGroup} (${componentShort(donation.component)})`,
    W / 2,
    488
  );
  ctx.fillText(
    `at ${donation.hospitalName || "Blood Bank"}, ${donation.city || profile.city || "India"}`,
    W / 2,
    528
  );
  ctx.fillStyle = "#0F766E";
  ctx.font = "700 26px 'Plus Jakarta Sans', 'Segoe UI', sans-serif";
  ctx.fillText(`on ${formatShortDate(donation.donatedAtMillis)}`, W / 2, 578);

  // Bottom badges / disclaimer
  ctx.fillStyle = "#5D5964";
  ctx.font = "500 18px 'Plus Jakarta Sans', 'Segoe UI', sans-serif";
  ctx.fillText("Self-reported / App-recorded appreciation badge · Official clinical records remain with the blood bank.", W / 2, 712);
  ctx.fillStyle = "#8E1B2E";
  ctx.font = "700 20px 'Outfit', 'Segoe UI', sans-serif";
  ctx.fillText(`rakhtsetu.pages.dev · Ref #${donation.id.slice(0, 8).toUpperCase()}`, W / 2, 756);

  const link = document.createElement("a");
  link.download = `Rakhtsetu-Certificate-${formatShortDate(donation.donatedAtMillis).replace(/\s+/g, "-")}.png`;
  link.href = canvas.toDataURL("image/png");
  link.click();
}

interface Props {
  profile: UserProfile;
  donationsCount: number;
  onClose: () => void;
  onToast: (msg: string) => void;
}

export const DonorCardModal: React.FC<Props> = ({ profile, donationsCount, onClose, onToast }) => {
  const [qrDataUrl, setQrDataUrl] = useState("");
  const cardCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const badges = computeDonorBadges(profile, donationsCount);

  // Privacy-safe QR payload: NO phone number, NO email!
  const qrPayload = `https://rakhtsetu.pages.dev/?donorRef=${encodeURIComponent(profile.userId.slice(0, 12))}&bg=${encodeURIComponent(profile.bloodGroup || "NA")}&city=${encodeURIComponent(profile.city || "India")}`;

  useEffect(() => {
    QRCode.toDataURL(qrPayload, {
      width: 240,
      margin: 1,
      color: { dark: "#18161c", light: "#ffffff" },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(""));
  }, [qrPayload]);

  const downloadCard = async () => {
    const W = 1080;
    const H = 640;
    const canvas = cardCanvasRef.current || document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, "#6E1322");
    grad.addColorStop(0.6, "#8E1B2E");
    grad.addColorStop(1, "#0F766E");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(0, 0, W, H, 36);
    ctx.fill();

    ctx.fillStyle = "rgba(255,255,255,0.1)";
    ctx.beginPath();
    ctx.arc(W - 80, 90, 220, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#FFFFFF";
    ctx.font = "800 38px 'Outfit', 'Segoe UI', sans-serif";
    ctx.fillText("RAKHTSETU", 60, 88);
    ctx.fillStyle = "rgba(255,255,255,0.8)";
    ctx.font = "500 20px 'Plus Jakarta Sans', 'Segoe UI', sans-serif";
    ctx.fillText("DIGITAL DONOR ID CARD · INDIA", 60, 120);

    // Blood Group pill
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.roundRect(60, 175, 165, 110, 24);
    ctx.fill();
    ctx.fillStyle = "#8E1B2E";
    ctx.font = "800 68px 'Outfit', 'Segoe UI', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(profile.bloodGroup || "—", 142, 253);

    ctx.textAlign = "left";
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "800 46px 'Outfit', 'Segoe UI', sans-serif";
    ctx.fillText((profile.displayName || "Donor").slice(0, 24), 60, 360);
    ctx.fillStyle = "rgba(255,255,255,0.88)";
    ctx.font = "600 26px 'Plus Jakarta Sans', 'Segoe UI', sans-serif";
    ctx.fillText(`${profile.city || "India"} · ${donationsCount} Donation${donationsCount === 1 ? "" : "s"}`, 60, 408);

    ctx.fillStyle = "#9EE6D8";
    ctx.font = "600 22px 'Plus Jakarta Sans', 'Segoe UI', sans-serif";
    ctx.fillText(`Status: ${profile.available ? "Available Donor" : "Paused / Member"}`, 60, 462);

    ctx.fillStyle = "rgba(255,255,255,0.75)";
    ctx.font = "500 18px 'Plus Jakarta Sans', 'Segoe UI', sans-serif";
    ctx.fillText(`ID: ${profile.userId.slice(0, 12).toUpperCase()} · No phone/email stored in QR`, 60, 580);

    if (qrDataUrl) {
      const img = new Image();
      await new Promise<void>((resolve) => {
        img.onload = () => resolve();
        img.onerror = () => resolve();
        img.src = qrDataUrl;
      });
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath();
      ctx.roundRect(W - 290, 180, 230, 230, 22);
      ctx.fill();
      ctx.drawImage(img, W - 275, 195, 200, 200);
      ctx.fillStyle = "rgba(255,255,255,0.88)";
      ctx.textAlign = "center";
      ctx.font = "600 18px 'Plus Jakarta Sans', 'Segoe UI', sans-serif";
      ctx.fillText("Hospital Check-in QR", W - 175, 444);
    }

    const link = document.createElement("a");
    link.download = `Rakhtsetu-Donor-Card-${(profile.bloodGroup || "ID").replace("+", "pos").replace("-", "neg")}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
    onToast("Digital Donor Card downloaded!");
  };

  return (
    <ModalShell onClose={onClose} maxWidth={460}>
      <div className="row-between">
        <div>
          <h2 className="row" style={{ gap: 8 }}>
            <Award size={20} style={{ color: "var(--brand)" }} /> Digital Donor Card
          </h2>
          <p className="text-xs text-muted">Privacy-safe QR (no phone or email inside QR)</p>
        </div>
        <button className="btn-icon" onClick={onClose} aria-label="Close">
          <X size={20} />
        </button>
      </div>

      <canvas ref={cardCanvasRef} style={{ display: "none" }} />

      <div
        style={{
          borderRadius: 20,
          padding: 20,
          color: "#ffffff",
          background: "linear-gradient(135deg, #6E1322 0%, #8E1B2E 58%, #0F766E 100%)",
          boxShadow: "var(--shadow-md)",
        }}
      >
        <div className="row-between" style={{ alignItems: "flex-start", gap: 12 }}>
          <div>
            <div style={{ fontSize: 11, letterSpacing: "0.1em", opacity: 0.85, fontWeight: 700 }}>
              RAKHTSETU · DIGITAL DONOR ID
            </div>
            <div
              style={{
                display: "inline-block",
                marginTop: 10,
                background: "#fff",
                color: "#8E1B2E",
                borderRadius: 12,
                padding: "4px 14px",
                fontWeight: 800,
                fontSize: 28,
                lineHeight: 1.1,
              }}
            >
              {profile.bloodGroup || "—"}
            </div>
            <div style={{ fontSize: 20, fontWeight: 800, marginTop: 10 }}>{profile.displayName || "Donor"}</div>
            <div style={{ fontSize: 12, opacity: 0.9 }}>
              {profile.city || "India"} · {donationsCount} donation{donationsCount === 1 ? "" : "s"} logged
            </div>
          </div>
          {qrDataUrl && (
            <div style={{ background: "#fff", padding: 6, borderRadius: 12, flexShrink: 0 }}>
              <img src={qrDataUrl} alt="Donor check-in QR" style={{ width: 92, height: 92, display: "block" }} />
            </div>
          )}
        </div>
        <div style={{ marginTop: 14, fontSize: 11, opacity: 0.8 }}>
          Ref ID: {profile.userId.slice(0, 12).toUpperCase()} · {profile.available ? "Available Donor" : "Paused / Member"}
        </div>
      </div>

      <div className="stack-xs">
        <div className="text-xs fw-bold text-muted">Earned Badges</div>
        <div className="row-wrap" style={{ gap: 6 }}>
          {badges.map((b) => (
            <span
              key={b.label}
              className="badge"
              style={{ background: `${b.color}1f`, color: b.color, border: `1px solid ${b.color}40` }}
            >
              {b.label}
            </span>
          ))}
        </div>
      </div>

      <div className="banner banner-safe text-xs" style={{ gap: 8 }}>
        <ShieldCheck size={16} style={{ color: "var(--safe)", flexShrink: 0 }} />
        <span>Works offline once loaded. Show this card at hospital camps for quick reference.</span>
      </div>

      <button className="btn btn-brand btn-full" onClick={downloadCard}>
        <Download size={17} /> Download Donor Card (PNG)
      </button>
    </ModalShell>
  );
};
