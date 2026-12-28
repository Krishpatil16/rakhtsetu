export interface SafetyTip {
  title: string;
  summary: string;
  category: string;
}

export const SAFETY_TIPS: SafetyTip[] = [
  {
    title: "Whole blood needs an exact ABO match",
    summary: "Whole blood contains both red cells and plasma, so O-negative cannot safely substitute for every group as whole blood. Exact ABO matching protects patients from transfusion reactions.",
    category: "Matching",
  },
  {
    title: "NBTC India waiting periods",
    summary: "Male donors wait 90 days after whole blood donation, while female donors wait 120 days. After whole blood, wait 28 days before platelet apheresis (SDP). SDP-to-SDP requires 48 hours.",
    category: "Eligibility",
  },
  {
    title: "Before you donate",
    summary: "Be 18–65 years old, weigh at least 45 kg (50 kg for apheresis), eat a light meal, drink plenty of water, and bring a valid photo ID to the hospital blood bank.",
    category: "Safety",
  },
  {
    title: "After you donate",
    summary: "Rest for 15 minutes at the blood bank, avoid heavy exercise for 24 hours, hydrate well, and contact the hospital if you feel dizzy or develop a fever within 48 hours.",
    category: "Aftercare",
  },
  {
    title: "Blood bank crossmatch is mandatory",
    summary: "App compatibility is an initial filter only. Every transfusion requires lab grouping, Rh typing, antibody screening, and crossmatching by a licensed medical team.",
    category: "Clinical",
  },
  {
    title: "Packed RBC vs Plasma (FFP)",
    summary: "O-negative is the universal red cell donor for packed RBCs in emergencies. For plasma (FFP), AB is the universal donor because it lacks anti-A and anti-B antibodies.",
    category: "Components",
  },
];
