import React from "react";
import { ShieldCheck, X } from "lucide-react";
import { ModalShell } from "./Motion";

export const PrivacyModal: React.FC<{ onClose: () => void }> = ({ onClose }) => (
  <ModalShell onClose={onClose}>
      <div className="row-between">
        <div className="row">
          <ShieldCheck size={20} style={{ color: "var(--brand)" }} />
          <h2>Privacy & Safety Policy</h2>
        </div>
        <button className="btn-icon" onClick={onClose} aria-label="Close">
          <X size={20} />
        </button>
      </div>

      <div className="stack-sm text-sm" style={{ lineHeight: 1.55 }}>
        <div>
          <h4>1. Phone Number Privacy</h4>
          <p className="text-muted text-xs">
            Your phone number is stored separately and is never publicly visible in the donor directory or request feed. Numbers are shared mutually only between the requester and a donor who explicitly accepts the request.
          </p>
        </div>
        <div>
          <h4>2. Location Privacy</h4>
          <p className="text-muted text-xs">
            Public donor discovery only stores coarse rounded coordinates (~1.6 km grid) — your exact home address is never exposed on the map.
          </p>
        </div>
        <div>
          <h4>3. Voluntary Donation Only</h4>
          <p className="text-muted text-xs">
            Rakhtsetu strictly supports voluntary, unpaid blood donation in alignment with NBTC India norms. Never pay money for blood — report suspicious requests immediately.
          </p>
        </div>
        <div>
          <h4>4. Medical Disclaimer</h4>
          <p className="text-muted text-xs">
            Blood group compatibility checks and NBTC waiting-period timers in this app are informational aids only. Every transfusion requires lab grouping, Rh typing, antibody screening, and crossmatching by a licensed blood bank.
          </p>
        </div>
        <div>
          <h4>5. Data Control</h4>
          <p className="text-muted text-xs">
            You can update your availability, location, or profile details anytime from Profile → Settings, or contact the platform team to request data deletion.
          </p>
        </div>
      </div>

      <button className="btn btn-brand btn-full" onClick={onClose}>
        Close
      </button>
  </ModalShell>
);
