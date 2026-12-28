import React, { useEffect, useRef, useState } from "react";
import { Check, Copy, Download, MessageCircle, Share2, ShieldCheck, X } from "lucide-react";
import { BloodRequest, componentShort, priorityInfo } from "../lib/types";
import { ModalShell } from "./Motion";

interface Props {
  request: BloodRequest;
  onClose: () => void;
  onToast: (msg: string) => void;
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxWidth: number, lineHeight: number, maxLines = 2) {
  const words = text.split(/\s+/).filter(Boolean);
  let line = "";
  let lineCount = 0;
  let curY = y;
  for (let i = 0; i < words.length; i++) {
    const test = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, curY);
      line = words[i];
      curY += lineHeight;
      lineCount += 1;
      if (lineCount >= maxLines - 1) {
        const rest = [line, ...words.slice(i + 1)].join(" ");
        let clipped = rest;
        while (ctx.measureText(clipped).width > maxWidth && clipped.length > 4) {
          clipped = clipped.slice(0, -1);
        }
        ctx.fillText(clipped === rest ? rest : `${clipped.trim()}…`, x, curY);
        return curY;
      }
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, curY);
  return curY;
}

function drawEmergencyPoster(canvas: HTMLCanvasElement, req: BloodRequest) {
  const W = 1080;
  const H = 1080;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const isCritical = req.priority === "RED_CRITICAL";
  const isUrgent = req.priority === "ORANGE_URGENT";
  const pLabel = isCritical ? "CRITICAL EMERGENCY" : isUrgent ? "URGENT BLOOD NEEDED" : "BLOOD DONATION REQUEST";
  const accent = isCritical ? "#D7263D" : isUrgent ? "#C2540A" : "#8E1B2E";

  // Background gradient
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, "#1C0D12");
  bg.addColorStop(0.55, "#2C1018");
  bg.addColorStop(1, "#0F171A");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Decorative glow
  const glow = ctx.createRadialGradient(540, 300, 40, 540, 300, 420);
  glow.addColorStop(0, `${accent}55`);
  glow.addColorStop(1, "transparent");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // Top border bar
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, W, 18);

  // Brand header
  ctx.fillStyle = "#FFFFFF";
  ctx.font = "700 42px 'Outfit', 'Segoe UI', sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("RAKHTSETU", W / 2, 92);
  ctx.fillStyle = "#FFB3BA";
  ctx.font = "500 22px 'Plus Jakarta Sans', 'Segoe UI', sans-serif";
  ctx.fillText("Verified Voluntary Blood Network · India", W / 2, 128);

  // Priority pill
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.roundRect(W / 2 - 220, 168, 440, 62, 31);
  ctx.fill();
  ctx.fillStyle = "#FFFFFF";
  ctx.font = "800 26px 'Plus Jakarta Sans', 'Segoe UI', sans-serif";
  ctx.fillText(pLabel, W / 2, 208);

  // Blood group circle
  ctx.save();
  ctx.beginPath();
  ctx.arc(W / 2, 395, 138, 0, Math.PI * 2);
  ctx.fillStyle = accent;
  ctx.fill();
  ctx.lineWidth = 10;
  ctx.strokeStyle = "rgba(255,255,255,0.22)";
  ctx.stroke();
  ctx.fillStyle = "#FFFFFF";
  ctx.font = "800 112px 'Outfit', 'Segoe UI', sans-serif";
  ctx.fillText(req.bloodGroup || "O+", W / 2, 434);
  ctx.restore();

  // Units + Component
  ctx.fillStyle = "#5EEAD4";
  ctx.font = "700 38px 'Outfit', 'Segoe UI', sans-serif";
  ctx.fillText(`${req.units} Unit${req.units > 1 ? "s" : ""} · ${componentShort(req.component)}`, W / 2, 592);

  // Info Card
  ctx.fillStyle = "rgba(255,255,255,0.08)";
  ctx.strokeStyle = "rgba(255,255,255,0.16)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(84, 636, W - 168, 224, 28);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#B9B2C2";
  ctx.font = "600 22px 'Plus Jakarta Sans', 'Segoe UI', sans-serif";
  ctx.fillText("HOSPITAL & LOCATION", W / 2, 690);

  ctx.fillStyle = "#FFFFFF";
  ctx.font = "700 42px 'Outfit', 'Segoe UI', sans-serif";
  wrapText(ctx, req.hospitalName || "Hospital Blood Bank", W / 2, 750, W - 240, 48, 2);

  ctx.fillStyle = "#E5DCE1";
  ctx.font = "600 30px 'Plus Jakarta Sans', 'Segoe UI', sans-serif";
  ctx.fillText(req.city || "India", W / 2, 830);

  // Privacy & no-money note
  ctx.fillStyle = "#9EE6D8";
  ctx.font = "600 22px 'Plus Jakarta Sans', 'Segoe UI', sans-serif";
  ctx.fillText("No personal phone number shown · Voluntary donation only (zero payment)", W / 2, 922);

  // Footer CTA
  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  ctx.roundRect(140, 956, W - 280, 74, 37);
  ctx.fill();
  ctx.fillStyle = "#8E1B2E";
  ctx.font = "800 30px 'Outfit', 'Segoe UI', sans-serif";
  ctx.fillText("Respond on rakhtsetu.pages.dev", W / 2, 1003);
}

export const EmergencyShareModal: React.FC<Props> = ({ request, onClose, onToast }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>("");
  const [copied, setCopied] = useState(false);

  const p = priorityInfo(request.priority);
  const mapsUrl =
    request.latitude && request.longitude
      ? `https://www.google.com/maps/search/?api=1&query=${request.latitude},${request.longitude}`
      : "";

  const shareText = [
    `🚨 *${p.label.toUpperCase()} BLOOD NEEDED — ${request.bloodGroup}*`,
    `Units: ${request.units} (${componentShort(request.component)})`,
    `Hospital: ${request.hospitalName}`,
    `City: ${request.city}`,
    mapsUrl ? `Map: ${mapsUrl}` : "",
    ``,
    `No phone leaked publicly. If you can help, respond safely on Rakhtsetu:`,
    `https://rakhtsetu.pages.dev`,
    ``,
    `_Voluntary donation only · Please never pay brokers._`,
  ]
    .filter(Boolean)
    .join("\n");

  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    drawEmergencyPoster(c, request);
    try {
      setPreviewUrl(c.toDataURL("image/png"));
    } catch {
      setPreviewUrl("");
    }
  }, [request]);

  const downloadPng = () => {
    const c = canvasRef.current;
    if (!c) return;
    const link = document.createElement("a");
    link.download = `Rakhtsetu-${request.bloodGroup.replace("+", "pos").replace("-", "neg")}-${(request.city || "India").replace(/\s+/g, "-")}.png`;
    link.href = c.toDataURL("image/png");
    link.click();
    onToast("Emergency card downloaded!");
  };

  const nativeShare = async () => {
    const c = canvasRef.current;
    try {
      if (navigator.share && c) {
        const blob = await new Promise<Blob | null>((resolve) => c.toBlob(resolve, "image/png"));
        if (blob) {
          const file = new File([blob], "rakhtsetu-emergency.png", { type: "image/png" });
          if (navigator.canShare && navigator.canShare({ files: [file] })) {
            await navigator.share({ title: `Urgent ${request.bloodGroup} Blood Needed`, text: shareText, files: [file] });
            return;
          }
        }
        await navigator.share({ title: `Urgent ${request.bloodGroup} Blood Needed`, text: shareText });
        return;
      }
      window.open(`https://wa.me/?text=${encodeURIComponent(shareText)}`, "_blank", "noopener,noreferrer");
    } catch (e) {
      if ((e as Error)?.name !== "AbortError") {
        onToast("Use Download PNG or WhatsApp button below.");
      }
    }
  };

  const copyMessage = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      onToast("WhatsApp message copied!");
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      onToast("Could not copy automatically.");
    }
  };

  return (
    <ModalShell onClose={onClose} maxWidth={480}>
      <div className="row-between">
        <div>
          <h2 className="row" style={{ gap: 8 }}>
            <MessageCircle size={20} style={{ color: "#16a34a" }} /> Share Emergency Card
          </h2>
          <p className="text-xs text-muted">Safe for WhatsApp groups — personal phone hidden</p>
        </div>
        <button className="btn-icon" onClick={onClose} aria-label="Close">
          <X size={20} />
        </button>
      </div>

      <canvas ref={canvasRef} style={{ display: "none" }} />
      {previewUrl && (
        <img
          src={previewUrl}
          alt={`Emergency ${request.bloodGroup} blood card`}
          style={{ width: "100%", borderRadius: 16, border: "1px solid var(--outline)", display: "block" }}
        />
      )}

      <div className="banner banner-safe text-xs" style={{ gap: 8 }}>
        <ShieldCheck size={16} style={{ color: "var(--safe)", flexShrink: 0 }} />
        <span>Privacy protected: Aapka personal phone number card ya message me leak nahi hota.</span>
      </div>

      <div className="pill-grid-2">
        <a
          className="btn btn-safe"
          href={`https://wa.me/?text=${encodeURIComponent(shareText)}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          <MessageCircle size={17} /> WhatsApp
        </a>
        <button className="btn btn-brand" onClick={nativeShare}>
          <Share2 size={17} /> Share Card
        </button>
      </div>
      <div className="pill-grid-2">
        <button className="btn btn-outline btn-sm" onClick={downloadPng}>
          <Download size={15} /> Download PNG
        </button>
        <button className="btn btn-outline btn-sm" onClick={copyMessage}>
          {copied ? <Check size={15} /> : <Copy size={15} />} {copied ? "Copied!" : "Copy Text"}
        </button>
      </div>
    </ModalShell>
  );
};
