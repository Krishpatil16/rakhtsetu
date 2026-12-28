import React, { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Building2, Heart, LogIn, ShieldCheck, Users } from "lucide-react";
import { SAFETY_TIPS } from "../data/education";
import { AppSiteConfig, SiteMediaItem, SiteReview } from "../lib/types";
import { PrivacyModal } from "../components/PrivacyModal";
import { ThemeMode, ThemeToggle } from "../components/ThemeToggle";
import { LanguageSwitcher, useLang } from "../lib/i18n";
import { listContainerVariants, listItemVariants } from "../components/Motion";

interface Props {
  siteConfig: AppSiteConfig;
  reviews: SiteReview[];
  media: SiteMediaItem[];
  theme: ThemeMode;
  onToggleTheme: () => void;
  onGoogleSignIn: (mode: "PATIENT_DONOR" | "HOSPITAL") => Promise<void>;
  authError: string | null;
}

export const LandingPage: React.FC<Props> = ({ siteConfig, reviews, media, theme, onToggleTheme, onGoogleSignIn, authError }) => {
  const { t } = useLang();
  const [loading, setLoading] = useState(false);
  const [showPrivacy, setShowPrivacy] = useState(false);

  const handleSignIn = async (mode: "PATIENT_DONOR" | "HOSPITAL") => {
    setLoading(true);
    try {
      await onGoogleSignIn(mode);
    } finally {
      setLoading(false);
    }
  };

  const approvedReviews = reviews.filter((r) => r.approved);
  const publishedMedia = media.filter((m) => m.published);

  return (
    <motion.div
      className="container-narrow stack"
      style={{ paddingTop: 22 }}
      variants={listContainerVariants}
      initial="initial"
      animate="animate"
    >
      {/* Header */}
      <div className="row-between">
        <div className="row">
          <img
            src={siteConfig.logoUrl || "/assets/logo.png"}
            alt={siteConfig.appTitle || "Rakhtsetu"}
            style={{ width: 46, height: 46, borderRadius: 12, objectFit: "cover" }}
          />
          <div>
            <h1 style={{ color: "var(--brand)", fontSize: 26, lineHeight: 1.1 }}>{siteConfig.appTitle || "Rakhtsetu"}</h1>
            <p className="text-xs text-muted">{siteConfig.tagline}</p>
          </div>
        </div>
        <div className="row" style={{ gap: 8 }}>
          <LanguageSwitcher compact />
          <ThemeToggle theme={theme} onToggle={onToggleTheme} compact />
        </div>
      </div>

      {/* Hero Card */}
      {siteConfig.showHero && (
        <motion.div className="hero-card" variants={listItemVariants}>
          <img src={siteConfig.heroUrl || "/assets/hero.jpg"} alt="Blood donation bridge" />
          <div className="hero-overlay" />
          <div className="hero-content">
            <h2 style={{ fontSize: 22, lineHeight: 1.2 }}>{siteConfig.heroHeadline}</h2>
            <p className="text-sm text-muted">{siteConfig.heroSubtitle}</p>
          </div>
        </motion.div>
      )}

      {/* Primary Entry */}
      <motion.div className="card-brand stack" variants={listItemVariants}>
        <div className="row">
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: "50%",
              background: "rgba(255,255,255,0.18)",
              display: "grid",
              placeItems: "center",
              flexShrink: 0,
            }}
          >
            <Users size={22} />
          </div>
          <div>
            <h2 style={{ fontSize: 22 }}>{t("landingDonorTitle")}</h2>
            <p className="text-xs" style={{ opacity: 0.88 }}>
              {siteConfig.allowPublicRegistration
                ? t("landingDonorSub")
                : "Sign in with an existing registered account"}
            </p>
          </div>
        </div>
        <motion.button
          whileTap={{ scale: 0.97 }}
          className="btn btn-white btn-lg btn-full"
          disabled={loading}
          onClick={() => handleSignIn("PATIENT_DONOR")}
        >
          {loading ? (
            <>
              <span className="spinner" style={{ width: 18, height: 18 }} /> Signing in...
            </>
          ) : (
            <>
              <LogIn size={19} /> {t("landingGoogleBtn")}
            </>
          )}
        </motion.button>
        {authError && (
          <div
            style={{
              background: "rgba(255,255,255,0.18)",
              padding: "10px 12px",
              borderRadius: 10,
              fontSize: 13,
            }}
          >
            {authError}
          </div>
        )}
      </motion.div>

      {/* Hospital Entry */}
      {siteConfig.showHospitalCard && siteConfig.allowHospitalRegistration && (
        <div className="card row-between">
          <div className="row flex-1">
            <Building2 size={20} style={{ color: "var(--muted)", flexShrink: 0 }} />
            <div>
              <div className="fw-bold text-sm">{t("landingHospitalTitle")}</div>
              <div className="text-xs text-muted">{t("landingHospitalSub")}</div>
            </div>
          </div>
          <button
            className="btn btn-outline btn-sm"
            disabled={loading}
            onClick={() => handleSignIn("HOSPITAL")}
          >
            {t("landingSignIn")}
          </button>
        </div>
      )}

      {/* Optional About Section (CMS controlled) */}
      {siteConfig.showAboutSection && siteConfig.aboutText && (
        <div className="card stack-xs">
          <h3>About {siteConfig.appTitle || "Rakhtsetu"}</h3>
          <p className="text-sm text-muted" style={{ lineHeight: 1.55 }}>{siteConfig.aboutText}</p>
        </div>
      )}

      {/* CMS Media Posts */}
      {publishedMedia.length > 0 && (
        <>
          <h3>Updates & Drives</h3>
          <div className="stack-sm">
            {publishedMedia.map((m) => (
              <div key={m.id} className="card stack-xs" style={{ padding: 12 }}>
                <img src={m.imageUrl} alt={m.title} style={{ width: "100%", maxHeight: 200, objectFit: "cover", borderRadius: 10 }} />
                <div className="fw-bold text-sm">{m.title}</div>
                {m.caption && <div className="text-xs text-muted">{m.caption}</div>}
              </div>
            ))}
          </div>
        </>
      )}

      {/* Safety Tips */}
      {siteConfig.showSafetyTips && (
        <>
          <h3 style={{ marginTop: 6 }}>{t("landingGoodToKnow")}</h3>
          <div className="stack-sm">
            {SAFETY_TIPS.slice(0, 3).map((tip) => (
              <div key={tip.title} className="card row" style={{ alignItems: "flex-start" }}>
                <Heart size={18} style={{ color: "var(--brand)", marginTop: 2, flexShrink: 0 }} />
                <div className="stack-xs">
                  <div className="fw-bold text-sm">{tip.title}</div>
                  <div className="text-xs text-muted">{tip.summary}</div>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {/* Approved Testimonials (CMS controlled) */}
      {approvedReviews.length > 0 && (
        <>
          <h3>Donor Stories</h3>
          <div className="stack-sm">
            {approvedReviews.slice(0, 4).map((r) => (
              <div key={r.id} className="card stack-xs">
                <div className="row-between">
                  <span className="fw-bold text-sm">{r.authorName} · {r.city}</span>
                  <span className="badge badge-urgent">★ {r.rating}</span>
                </div>
                <p className="text-xs text-muted">{r.message}</p>
              </div>
            ))}
          </div>
        </>
      )}

      {/* Clinical Notice */}
      <div className="banner banner-brand">
        <ShieldCheck size={18} style={{ color: "var(--brand)", flexShrink: 0 }} />
        <p className="text-xs">{t("landingDisclaimer")}</p>
      </div>

      <div className="row" style={{ justifyContent: "center", gap: 14, paddingTop: 6 }}>
        <span className="text-xs text-muted" style={{ opacity: 0.7 }}>{siteConfig.footerText || "Rakhtsetu India · v2.0"}</span>
        <button className="text-xs text-brand fw-bold" onClick={() => setShowPrivacy(true)}>
          Privacy & Safety Policy
        </button>
      </div>

      <AnimatePresence>
        {showPrivacy && <PrivacyModal key="privacy-modal" onClose={() => setShowPrivacy(false)} />}
      </AnimatePresence>
    </motion.div>
  );
};
