import React, { useState } from "react";
import { AlertTriangle, CheckCircle2, ClipboardCheck, ShieldCheck, X } from "lucide-react";
import { ModalShell } from "./Motion";

interface Props {
  age: number;
  weightKg: number;
  isApheresis?: boolean;
  onClose: () => void;
  onComplete: (passed: boolean) => void;
}

const QUESTIONS = [
  {
    id: "fever",
    label: "No fever, cold, cough, or active infection in the last 14 days",
    hint: "Even mild flu/viral infection requires temporary recovery.",
  },
  {
    id: "tattoo",
    label: "No tattoo, body piercing, or acupuncture in the last 6 months",
    hint: "Standard NBTC window-period safety precaution.",
  },
  {
    id: "surgery",
    label: "No major surgery, blood transfusion, or antibiotic course recently",
    hint: "Wait until cleared by your treating doctor.",
  },
  {
    id: "gap",
    label: "NBTC donation gap completed (Male ≥90d / Female ≥120d whole blood; Platelets ≥14d)",
    hint: "Check Help → Waiting Period Calculator if unsure.",
  },
  {
    id: "meal",
    label: "Had a light meal & water today (not fasting / empty stomach)",
    hint: "Reduces dizziness during and after donation.",
  },
];

export const RapidPassModal: React.FC<Props> = ({ age, weightKg, isApheresis = false, onClose, onComplete }) => {
  const [answers, setAnswers] = useState<Record<string, boolean>>({});
  const minWeight = isApheresis ? 50 : 45;
  const ageOk = age >= 18 && age <= 65;
  const weightOk = weightKg >= minWeight;
  const checkedCount = QUESTIONS.filter((q) => answers[q.id]).length;
  const allChecksPassed = ageOk && weightOk && checkedCount === QUESTIONS.length;

  const toggle = (id: string) => setAnswers((prev) => ({ ...prev, [id]: !prev[id] }));

  return (
    <ModalShell onClose={onClose} maxWidth={480}>
      <div className="row-between">
        <div>
          <h2 className="row" style={{ gap: 8 }}>
            <ClipboardCheck size={20} style={{ color: "var(--safe)" }} /> NBTC RapidPass Check
          </h2>
          <p className="text-xs text-muted">60-second pre-donation self-screening</p>
        </div>
        <button className="btn-icon" onClick={onClose} aria-label="Close">
          <X size={20} />
        </button>
      </div>

      {/* Automatic checks from entered age/weight */}
      <div className={`banner ${ageOk && weightOk ? "banner-safe" : "banner-urgent"} stack-xs`} style={{ alignItems: "flex-start" }}>
        <div className="fw-bold text-xs row" style={{ gap: 6 }}>
          {ageOk && weightOk ? <CheckCircle2 size={15} /> : <AlertTriangle size={15} />}
          Basic vitals: Age {age} yrs (18–65) · Weight {weightKg} kg (min {minWeight} kg{isApheresis ? " for SDP/Platelets" : ""})
        </div>
        {(!ageOk || !weightOk) && (
          <p className="text-xs">Please update age/weight in the form to meet NBTC guidelines.</p>
        )}
      </div>

      <div className="stack-xs">
        {QUESTIONS.map((q) => {
          const checked = Boolean(answers[q.id]);
          return (
            <label
              key={q.id}
              style={{
                display: "flex",
                gap: 10,
                alignItems: "flex-start",
                padding: "10px 12px",
                borderRadius: 12,
                border: `1.5px solid ${checked ? "var(--safe)" : "var(--outline)"}`,
                background: checked ? "var(--safe-soft)" : "var(--surface)",
                cursor: "pointer",
              }}
            >
              <input
                type="checkbox"
                className="checkbox"
                style={{ marginTop: 2 }}
                checked={checked}
                onChange={() => toggle(q.id)}
              />
              <div>
                <div className="text-xs fw-bold">{q.label}</div>
                <div className="text-xs text-muted">{q.hint}</div>
              </div>
            </label>
          );
        })}
      </div>

      <div className={`banner ${allChecksPassed ? "banner-safe" : "banner-brand"} text-xs`}>
        <ShieldCheck size={16} style={{ flexShrink: 0, color: allChecksPassed ? "var(--safe)" : "var(--brand)" }} />
        <span>
          {allChecksPassed
            ? "RapidPass Ready! Aap donation ke liye prima-facie eligible lagte hain. Final hemoglobin & BP check blood bank doctor karenge."
            : `${checkedCount}/${QUESTIONS.length} checks ticked. Final medical screening always happens at the hospital blood bank.`}
        </span>
      </div>

      <div className="row">
        <button className="btn btn-outline flex-1" onClick={onClose}>
          Close
        </button>
        <button
          className={`btn flex-1 ${allChecksPassed ? "btn-safe" : "btn-outline"}`}
          onClick={() => {
            onComplete(allChecksPassed);
            onClose();
          }}
        >
          {allChecksPassed ? "Apply RapidPass" : "Skip for now"}
        </button>
      </div>
    </ModalShell>
  );
};
