import React, { createContext, useContext, useState } from "react";

export type AppLang = "en" | "hinglish" | "hi";

const STORAGE_KEY = "rakhtsetu-lang";

const DICT = {
  en: {
    needBlood: "Need Blood",
    donateBlood: "Donate Blood",
    alertDonors: "Alert Nearby Donors",
    addStock: "Add Stock",
    organizeCamp: "Organize Blood Camp",
    nearbyRequests: "Nearby requests",
    mapTitle: "Map & Hospitals",
    mapHospitalTitle: "Partner Hospitals & Donor Map",
    helpTitle: "Help & Guidelines",
    profileTitle: "Profile",
    requestBlood: "Request Blood",
    donateHere: "Donate Here",
    requestTransfer: "Request Transfer",
    yourHospital: "Your Hospital",
    findLiveNearby: "Find live nearby",
    allIndia: "All India",
    nearbyFilter: "Nearby",
    rareBloodTitle: "Rare Blood Groups (Bombay hh / Rh-null)",
    helplinesTitle: "Emergency Helplines (India)",
    liveLocalStock: "Live Blood Bank Stock Near You",
    landingDonorTitle: "Donor & Patient",
    landingDonorSub: "Sign in once, then donate or post an urgent blood request",
    landingGoogleBtn: "Continue with Google",
    landingHospitalTitle: "Hospital / Blood Bank",
    landingHospitalSub: "Track blood storage and alert nearby donors",
    landingSignIn: "Sign in",
    landingGoodToKnow: "Good to know",
    landingDisclaimer: "Always confirm blood grouping, Rh typing, and donor eligibility with a licensed hospital blood bank before transfusion.",
    onboardingTitle: "Finish your setup",
    onboardingSub: "One quick step so real donors, patients, and hospitals can coordinate safely.",
    onboardingSave: "Save & continue",
    pendingBadge: "Pending Admin Verification",
    pendingTitle: "Wait for Admin Verification",
    pendingSub: "Your hospital account is registered! For safety, blood storage, patient requests, and donor bookings unlock after Admin verification.",
    navHome: "Home",
    navMap: "Map",
    navHelp: "Help",
    navProfile: "Profile",
  },
  hinglish: {
    needBlood: "Blood chahiye",
    donateBlood: "Donate Blood",
    alertDonors: "Nearby Donors ko Alert karo",
    addStock: "Stock Jodo",
    organizeCamp: "Blood Camp Lagao",
    nearbyRequests: "Aas paas ki requests",
    mapTitle: "Map & Hospitals",
    mapHospitalTitle: "Partner Hospitals & Donor Map",
    helpTitle: "Help & Safety Rules",
    profileTitle: "Profile",
    requestBlood: "Blood Request",
    donateHere: "Yahan Donate karo",
    requestTransfer: "Stock Transfer Maango",
    yourHospital: "Aapka Hospital",
    findLiveNearby: "Live hospitals dhundho",
    allIndia: "Poora India",
    nearbyFilter: "Aas Paas",
    rareBloodTitle: "Rare Blood Groups (Bombay hh / Rh-null)",
    helplinesTitle: "Emergency Helplines (India)",
    liveLocalStock: "Aas Paas Live Blood Bank Stock",
    landingDonorTitle: "Donor & Patient",
    landingDonorSub: "Ek baar sign in karo, phir donate ya urgent blood request bhejo",
    landingGoogleBtn: "Google se Continue karein",
    landingHospitalTitle: "Hospital / Blood Bank",
    landingHospitalSub: "Blood storage manage karein aur nearby donors ko alert bhejein",
    landingSignIn: "Sign in",
    landingGoodToKnow: "Zaroori Jaankari",
    landingDisclaimer: "Transfusion se pehle licensed hospital blood bank mein blood group, Rh typing aur eligibility zaroor confirm karein.",
    onboardingTitle: "Setup Poora Karein",
    onboardingSub: "Ek quick step taaki real donors, patients aur hospitals safely connect ho sakein.",
    onboardingSave: "Save & Continue",
    pendingBadge: "Pending Admin Verification",
    pendingTitle: "Admin Verification ka Wait Karein",
    pendingSub: "Aapka hospital account register ho chuka hai! Security ke liye, blood storage, patient requests aur donor bookings unlock hone se pehle Admin verification zaroori hai.",
    navHome: "Home",
    navMap: "Map",
    navHelp: "Help",
    navProfile: "Profile",
  },
  hi: {
    needBlood: "रक्त चाहिए",
    donateBlood: "रक्तदान करें",
    alertDonors: "नज़दीकी दाताओं को सूचित करें",
    addStock: "स्टॉक जोड़ें",
    organizeCamp: "रक्तदान शिविर बनाएं",
    nearbyRequests: "नज़दीकी अनुरोध",
    mapTitle: "मानचित्र और अस्पताल",
    mapHospitalTitle: "सहयोगी अस्पताल और दाता मानचित्र",
    helpTitle: "सहायता और सुरक्षा नियम",
    profileTitle: "प्रोफ़ाइल",
    requestBlood: "रक्त मांगें",
    donateHere: "यहाँ दान करें",
    requestTransfer: "स्टॉक ट्रांसफर मांगें",
    yourHospital: "आपका अस्पताल",
    findLiveNearby: "नज़दीकी अस्पताल खोजें",
    allIndia: "पूरा भारत",
    nearbyFilter: "नज़दीकी",
    rareBloodTitle: "दुर्लभ रक्त समूह (Bombay hh / Rh-null)",
    helplinesTitle: "आपातकालीन हेल्पलाइन (भारत)",
    liveLocalStock: "नज़दीकी लाइव ब्लड बैंक स्टॉक",
    landingDonorTitle: "दाता और रोगी",
    landingDonorSub: "एक बार साइन इन करें, फिर रक्तदान करें या आपातकालीन अनुरोध भेजें",
    landingGoogleBtn: "Google से जारी रखें",
    landingHospitalTitle: "अस्पताल / ब्लड बैंक",
    landingHospitalSub: "रक्त भंडार ट्रैक करें और नज़दीकी दाताओं को सूचित करें",
    landingSignIn: "साइन इन",
    landingGoodToKnow: "महत्वपूर्ण जानकारी",
    landingDisclaimer: "रक्त चढ़ाने से पहले किसी लाइसेंस प्राप्त अस्पताल ब्लड बैंक में रक्त समूह और पात्रता की पुष्टि अवश्य करें।",
    onboardingTitle: "अपना सेटअप पूरा करें",
    onboardingSub: "एक छोटा चरण ताकि वास्तविक दाता, रोगी और अस्पताल सुरक्षित रूप से जुड़ सकें।",
    onboardingSave: "सेव करें और आगे बढ़ें",
    pendingBadge: "एडमिन सत्यापन लंबित",
    pendingTitle: "एडमिन सत्यापन की प्रतीक्षा करें",
    pendingSub: "आपका अस्पताल खाता पंजीकृत हो गया है! सुरक्षा के लिए एडमिन सत्यापन के बाद ही ब्लड स्टोरेज और अनुरोध खुलेंगे।",
    navHome: "होम",
    navMap: "मानचित्र",
    navHelp: "सहायता",
    navProfile: "प्रोफ़ाइल",
  },
} as const;

export type I18nKey = keyof typeof DICT.en;

interface LangContextValue {
  lang: AppLang;
  setLang: (l: AppLang) => void;
  t: (k: I18nKey) => string;
}

const LangContext = createContext<LangContextValue>({
  lang: "hinglish",
  setLang: () => undefined,
  t: (k) => DICT.hinglish[k],
});

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<AppLang>(() => {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === "en" || saved === "hinglish" || saved === "hi") return saved;
    return "hinglish";
  });

  const setLang = (next: AppLang) => {
    setLangState(next);
    window.localStorage.setItem(STORAGE_KEY, next);
  };

  const t = (k: I18nKey) => DICT[lang][k] ?? DICT.en[k];

  return <LangContext.Provider value={{ lang, setLang, t }}>{children}</LangContext.Provider>;
};

export function useLang() {
  return useContext(LangContext);
}

export const LanguageSwitcher: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { lang, setLang } = useLang();
  const opts: { id: AppLang; label: string }[] = [
    { id: "en", label: compact ? "EN" : "English" },
    { id: "hinglish", label: compact ? "HG" : "Hinglish" },
    { id: "hi", label: compact ? "हिं" : "हिन्दी" },
  ];
  return (
    <div
      className="row"
      style={{
        gap: 2,
        padding: 3,
        borderRadius: 999,
        border: "1px solid var(--outline)",
        background: "var(--surface)",
      }}
      role="group"
      aria-label="Language switcher"
    >
      {opts.map((o) => {
        const active = lang === o.id;
        return (
          <button
            key={o.id}
            type="button"
            onClick={() => setLang(o.id)}
            style={{
              padding: compact ? "3px 8px" : "5px 11px",
              borderRadius: 999,
              border: "none",
              fontSize: 11,
              fontWeight: 700,
              cursor: "pointer",
              background: active ? "var(--brand)" : "transparent",
              color: active ? "var(--on-brand)" : "var(--muted)",
            }}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
};
