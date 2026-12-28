import React, { useState } from "react";
import { AlertTriangle, CalendarClock, Phone, ShieldCheck } from "lucide-react";
import { BiologicalSex, BLOOD_GROUPS, BloodComponent, BloodGroup, COMPONENT_OPTIONS, SiteFaq } from "../lib/types";
import { useLang } from "../lib/i18n";
import {
  compatibleDonorGroups,
  daysRemainingToDonate,
  formatShortDate,
  minimumWaitingDays,
  nextEligibleDateMillis,
} from "../lib/bloodEngine";
import { SAFETY_TIPS } from "../data/education";

export const HelpPage: React.FC<{ faqs?: SiteFaq[] }> = ({ faqs = [] }) => {
  const { t } = useLang();
  const publishedFaqs = faqs.filter((f) => f.published);
  const [recipient, setRecipient] = useState<BloodGroup>("B+");
  const [component, setComponent] = useState<BloodComponent>("WHOLE_BLOOD");
  const compatible = compatibleDonorGroups(recipient, component);

  // NBTC Waiting Period Calculator
  const [calcSex, setCalcSex] = useState<BiologicalSex>("MALE");
  const [calcLastComp, setCalcLastComp] = useState<BloodComponent>("WHOLE_BLOOD");
  const [calcNextComp, setCalcNextComp] = useState<BloodComponent>("WHOLE_BLOOD");
  const [calcDateStr, setCalcDateStr] = useState("");

  const lastMillis = calcDateStr ? new Date(calcDateStr).getTime() : 0;
  const minGap = minimumWaitingDays(calcSex, calcLastComp, calcNextComp);
  const daysLeft = lastMillis > 0 ? daysRemainingToDonate(lastMillis, calcSex, calcLastComp, calcNextComp) : 0;
  const nextDate = lastMillis > 0 ? nextEligibleDateMillis(lastMillis, calcSex, calcLastComp, calcNextComp) : 0;

  return (
    <div className="container stack">
      <div>
        <h1 style={{ color: "var(--brand)", fontSize: 28 }}>{t("helpTitle")}</h1>
        <p className="text-xs text-muted">Blood compatibility, NBTC rules, rare blood groups, and emergency helplines</p>
      </div>

      {/* Emergency Helplines (India) */}
      <div className="card stack-sm" style={{ borderColor: "var(--action)" }}>
        <div className="row" style={{ gap: 8 }}>
          <Phone size={18} style={{ color: "var(--action)" }} />
          <h3>{t("helplinesTitle")}</h3>
        </div>
        <div className="pill-grid-2">
          <a className="btn btn-action btn-sm" href="tel:112">
            <Phone size={14} /> Call 112 (Emergency)
          </a>
          <a className="btn btn-outline btn-sm" href="tel:108">
            <Phone size={14} /> Call 108 (Ambulance)
          </a>
        </div>
      </div>

      {/* Rare Blood Group Registry Info */}
      <div className="card stack-sm" style={{ borderColor: "var(--urgent)" }}>
        <div className="row" style={{ gap: 8 }}>
          <AlertTriangle size={18} style={{ color: "var(--urgent)" }} />
          <h3>{t("rareBloodTitle")}</h3>
        </div>
        <p className="text-xs text-muted" style={{ lineHeight: 1.55 }}>
          <strong>Bombay Blood Group (hh phenotype)</strong> O-negative se bhi match nahi karta — isko sirf dusre Bombay blood group donor se blood lagta hai. Pehle hospital blood bank se re-confirm karein aur immediate family members ko test karwayein.
        </p>
        <div className="row-wrap" style={{ gap: 8 }}>
          <a
            className="btn btn-outline btn-sm"
            href="https://www.bombaybloodgroup.org"
            target="_blank"
            rel="noopener noreferrer"
          >
            Sankalp Rare Registry ↗
          </a>
          <a
            className="btn btn-outline btn-sm"
            href="https://eraktkosh.mohfw.gov.in"
            target="_blank"
            rel="noopener noreferrer"
          >
            eRaktKosh Govt Portal ↗
          </a>
        </div>
      </div>

      <div className="banner banner-brand">
        <ShieldCheck size={18} style={{ color: "var(--brand)", flexShrink: 0 }} />
        <p className="text-xs">
          Always verify final cross-matching and donor eligibility at a licensed hospital blood bank.
        </p>
      </div>

      {/* Interactive Compatibility Checker */}
      <div className="card stack">
        <div>
          <h3>Compatibility checker</h3>
          <p className="text-xs text-muted">See which donor groups can safely donate for a patient</p>
        </div>

        <div className="field">
          <span className="field-label">Patient blood group</span>
          <div className="pill-grid-4">
            {BLOOD_GROUPS.map((bg) => (
              <button key={bg} className={`pill ${recipient === bg ? "selected" : ""}`} onClick={() => setRecipient(bg)}>
                {bg}
              </button>
            ))}
          </div>
        </div>

        <div className="field">
          <span className="field-label">Component</span>
          <div className="pill-grid-2">
            {COMPONENT_OPTIONS.map((c) => (
              <button key={c.value} className={`pill ${component === c.value ? "selected" : ""}`} onClick={() => setComponent(c.value)}>
                {c.short}
              </button>
            ))}
          </div>
        </div>

        <div className="banner banner-safe stack-xs" style={{ alignItems: "flex-start" }}>
          <div className="fw-bold text-sm text-safe">Compatible donors for {recipient}</div>
          <div className="row-wrap">
            {compatible.map((g) => (
              <span key={g} className="badge badge-safe" style={{ fontSize: 13, padding: "5px 12px" }}>
                {g}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* NBTC Waiting Period Calculator */}
      <div className="card stack">
        <div className="row">
          <CalendarClock size={20} style={{ color: "var(--brand)" }} />
          <div>
            <h3>NBTC Waiting Period Calculator</h3>
            <p className="text-xs text-muted">Check when you can safely donate again</p>
          </div>
        </div>

        <div className="pill-grid-3">
          <button className={`pill ${calcSex === "MALE" ? "selected" : ""}`} onClick={() => setCalcSex("MALE")}>
            Male
          </button>
          <button className={`pill ${calcSex === "FEMALE" ? "selected" : ""}`} onClick={() => setCalcSex("FEMALE")}>
            Female
          </button>
          <button className={`pill ${calcSex === "OTHER" ? "selected" : ""}`} onClick={() => setCalcSex("OTHER")}>
            Other
          </button>
        </div>

        <div className="pill-grid-2">
          <label className="field">
            <span className="field-label">Last donated</span>
            <select className="select" value={calcLastComp} onChange={(e) => setCalcLastComp(e.target.value as BloodComponent)}>
              {COMPONENT_OPTIONS.map((c) => (
                <option key={c.value} value={c.value}>{c.short}</option>
              ))}
            </select>
          </label>
          <label className="field">
            <span className="field-label">Next donation</span>
            <select className="select" value={calcNextComp} onChange={(e) => setCalcNextComp(e.target.value as BloodComponent)}>
              {COMPONENT_OPTIONS.map((c) => (
                <option key={c.value} value={c.value}>{c.short}</option>
              ))}
            </select>
          </label>
        </div>

        <label className="field">
          <span className="field-label">Last donation date (optional)</span>
          <input
            type="date"
            className="input"
            max={new Date().toISOString().split("T")[0]}
            value={calcDateStr}
            onChange={(e) => setCalcDateStr(e.target.value)}
          />
        </label>

        <div className={`banner ${daysLeft > 0 ? "banner-urgent" : "banner-safe"} stack-xs`} style={{ alignItems: "flex-start" }}>
          <div className={`fw-bold text-sm ${daysLeft > 0 ? "text-urgent" : "text-safe"}`}>
            Minimum gap: {minGap} days
          </div>
          <div className="text-xs text-muted">
            {lastMillis === 0
              ? "Pick your last donation date above to see exact eligibility."
              : daysLeft > 0
              ? `${daysLeft} days remaining · Eligible on ${formatShortDate(nextDate)}`
              : "You have completed the waiting period and may be eligible (subject to blood bank screening)."}
          </div>
        </div>
      </div>

      {publishedFaqs.length > 0 && (
        <>
          <h3>Frequently Asked Questions</h3>
          <div className="stack-sm">
            {publishedFaqs.map((faq) => (
              <div key={faq.id} className="card stack-xs">
                <span className="badge badge-brand" style={{ alignSelf: "flex-start" }}>{faq.category}</span>
                <div className="fw-bold text-sm">{faq.question}</div>
                <p className="text-xs text-muted">{faq.answer}</p>
              </div>
            ))}
          </div>
        </>
      )}

      <h3>NBTC safety guide</h3>
      <div className="stack-sm">
        {SAFETY_TIPS.map((tip) => (
          <div key={tip.title} className="card stack-xs">
            <span className="badge badge-safe" style={{ alignSelf: "flex-start" }}>
              {tip.category}
            </span>
            <div className="fw-bold text-sm">{tip.title}</div>
            <p className="text-xs text-muted">{tip.summary}</p>
          </div>
        ))}
      </div>
    </div>
  );
};
