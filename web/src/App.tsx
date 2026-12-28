import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, MotionConfig } from "framer-motion";
import { getRedirectResult, onAuthStateChanged, signInWithPopup, signInWithRedirect, signOut, User } from "firebase/auth";
import { AlertTriangle, HelpCircle, Home, MapPin, Navigation, RefreshCw, User as UserIcon } from "lucide-react";
import { auth, googleProvider, isAuthorizedAdmin } from "./lib/firebase";
import { compatibleDonorGroups, haversineKm } from "./lib/bloodEngine";
import { LanguageProvider } from "./lib/i18n";
import {
  initAlertAudioUnlock,
  isSoundEnabled,
  playAlertSound,
  requestBrowserAlertPermission,
  setSoundEnabled,
} from "./lib/alertSound";
import * as repo from "./lib/repository";
import {
  AppNotification,
  AppSiteConfig,
  AuditLog,
  BloodCamp,
  BloodComponent,
  BloodGroup,
  BloodRequest,
  DEFAULT_INTEGRATIONS,
  DEFAULT_SITE_CONFIG,
  DonationRecord,
  DonationRequest,
  DonorPublicProfile,
  FraudReport,
  getHospitalAccessStatus,
  HospitalEntry,
  HospitalInventoryItem,
  HospitalPublicProfile,
  IntegrationSettings,
  isPendingHospitalVerification,
  RequestAcceptance,
  SiteFaq,
  SiteMediaItem,
  SiteReview,
  UserProfile,
  UserRole,
} from "./lib/types";
import { LandingPage } from "./pages/LandingPage";
import { OnboardingPage } from "./pages/OnboardingPage";
import { HomePage } from "./pages/HomePage";
import { HelpPage } from "./pages/HelpPage";
import { ProfilePage } from "./pages/ProfilePage";
import { HospitalPendingPage } from "./pages/HospitalPendingPage";
import { CreateRequestModal } from "./components/CreateRequestModal";
import { DonateBloodModal } from "./components/DonateBloodModal";
import { BloodDrop } from "./components/BloodDrop";
import { ThemeMode, ThemeToggle } from "./components/ThemeToggle";
import { FullPageSkeleton, ModalShell, PageTransition, toastVariants } from "./components/Motion";
import { BeforeInstallPromptEvent, InstallAppModal } from "./components/InstallAppModal";

// Code-split heavy Admin Console and Leaflet Map chunks for faster initial mobile load
const AdminDashboard = React.lazy(() => import("./pages/AdminDashboard").then((m) => ({ default: m.AdminDashboard })));
const MapPage = React.lazy(() => import("./pages/MapPage").then((m) => ({ default: m.MapPage })));

type Tab = "home" | "map" | "help" | "profile";

export function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [entryMode, setEntryMode] = useState<"PATIENT_DONOR" | "HOSPITAL">(() => {
    const saved = window.sessionStorage.getItem("rakhtsetu-entry-mode");
    return saved === "HOSPITAL" ? "HOSPITAL" : "PATIENT_DONOR";
  });
  const [isAdminRoute, setIsAdminRoute] = useState(() => window.location.pathname === "/admin");
  const [theme, setTheme] = useState<ThemeMode>(() => {
    const saved = window.localStorage.getItem("rakhtsetu-theme");
    if (saved === "light" || saved === "dark") return saved;
    return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  });
  const [soundEnabled, setSoundEnabledState] = useState<boolean>(() => isSoundEnabled());

  useEffect(() => {
    initAlertAudioUnlock();
  }, []);

  const toggleSound = () => {
    setSoundEnabledState((prev) => {
      const next = !prev;
      setSoundEnabled(next);
      if (next) playAlertSound("normal", true);
      emitToast(next ? "Alert sound ON" : "Alert sound muted");
      return next;
    });
  };

  const handleEnableBrowserAlerts = async () => {
    const res = await requestBrowserAlertPermission();
    if (res === "granted") {
      playAlertSound("normal", true);
      emitToast("Browser notifications & sound enabled!");
    } else if (res === "denied") {
      emitToast("Notifications blocked — allow them in browser site settings.");
    } else {
      emitToast("Browser notifications not available here.");
    }
  };

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    window.localStorage.setItem("rakhtsetu-theme", theme);
  }, [theme]);

  const toggleTheme = () => setTheme((prev) => (prev === "dark" ? "light" : "dark"));

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);
  const [roleView, setRoleView] = useState<UserRole>("PATIENT");
  const [tab, setTab] = useState<Tab>("home");

  // Public CMS state (loads immediately before sign-in too!)
  const [siteConfig, setSiteConfig] = useState<AppSiteConfig>(DEFAULT_SITE_CONFIG);
  const [faqs, setFaqs] = useState<SiteFaq[]>([]);
  const [reviews, setReviews] = useState<SiteReview[]>([]);
  const [media, setMedia] = useState<SiteMediaItem[]>([]);

  // Authed real-time data
  const [activeRequests, setActiveRequests] = useState<BloodRequest[]>([]);
  const [myRequests, setMyRequests] = useState<BloodRequest[]>([]);
  const [publicDonors, setPublicDonors] = useState<DonorPublicProfile[]>([]);
  const [allInventory, setAllInventory] = useState<HospitalInventoryItem[]>([]);
  const [myInventory, setMyInventory] = useState<HospitalInventoryItem[]>([]);
  const [bloodCamps, setBloodCamps] = useState<BloodCamp[]>([]);
  const [publicHospitals, setPublicHospitals] = useState<HospitalPublicProfile[]>([]);
  const [myDonationRequests, setMyDonationRequests] = useState<DonationRequest[]>([]);
  const [incomingDonations, setIncomingDonations] = useState<DonationRequest[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [donations, setDonations] = useState<DonationRecord[]>([]);
  const [acceptedIds, setAcceptedIds] = useState<Set<string>>(new Set());
  const [declinedIds, setDeclinedIds] = useState<Set<string>>(new Set());

  // Admin-only data
  const [adminUsers, setAdminUsers] = useState<UserProfile[]>([]);
  const [adminUsersLoaded, setAdminUsersLoaded] = useState(false);
  const [adminUsersLimit, setAdminUsersLimit] = useState(200);
  const [adminAllRequests, setAdminAllRequests] = useState<BloodRequest[]>([]);
  const [adminReqsLoaded, setAdminReqsLoaded] = useState(false);
  const [adminRequestsLimit, setAdminRequestsLimit] = useState(200);
  const [adminReports, setAdminReports] = useState<FraudReport[]>([]);
  const [adminReportsLoaded, setAdminReportsLoaded] = useState(false);
  const [adminLogs, setAdminLogs] = useState<AuditLog[]>([]);
  const [integrations, setIntegrations] = useState<IntegrationSettings>(DEFAULT_INTEGRATIONS);
  const adminAlertRef = useRef<{
    initUsers: boolean;
    initReqs: boolean;
    initReports: boolean;
    pendingHospUids: Set<string>;
    hospStatuses: Map<string, string>;
    reqIds: Set<string>;
    openReportIds: Set<string>;
  }>({
    initUsers: false,
    initReqs: false,
    initReports: false,
    pendingHospUids: new Set(),
    hospStatuses: new Map(),
    reqIds: new Set(),
    openReportIds: new Set(),
  });

  const [donorsModalReqId, setDonorsModalReqId] = useState<string | null>(null);
  const [donorsList, setDonorsList] = useState<RequestAcceptance[]>([]);
  const [urgentPopup, setUrgentPopup] = useState<BloodRequest | null>(null);
  const [showCreateReq, setShowCreateReq] = useState(false);
  const [showDonateModal, setShowDonateModal] = useState(false);
  const [preselectedHospital, setPreselectedHospital] = useState<HospitalEntry | null>(null);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showInstallModal, setShowInstallModal] = useState(false);
  const installShownThisSessionRef = useRef(false);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const [mapCity, setMapCity] = useState("");
  const [mapLat, setMapLat] = useState(0);
  const [mapLon, setMapLon] = useState(0);

  const seenRequestIdsRef = useRef<Set<string>>(new Set());
  const initialReqsLoadedRef = useRef(false);
  const seenNotifIdsRef = useRef<Set<string>>(new Set());
  const initialNotifsLoadedRef = useRef(false);

  const isAdminAuthorized = useMemo(
    () => isAuthorizedAdmin(user?.email, user?.emailVerified),
    [user?.email, user?.emailVerified]
  );

  const emitToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3600);
  };

  const navigate = (path: "/" | "/admin") => {
    if (window.location.pathname !== path) {
      window.history.pushState({}, "", path);
    }
    setIsAdminRoute(path === "/admin");
  };

  useEffect(() => {
    const onPop = () => setIsAdminRoute(window.location.pathname === "/admin");
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  // Capture native PWA beforeinstallprompt (Android Chrome / Desktop Chrome)
  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  // Show Install App / APK popup once after login (unless running standalone or dismissed permanently)
  useEffect(() => {
    if (!user || !profile?.onboardingCompleted || isAdminRoute) return;
    if (installShownThisSessionRef.current) return;
    const isStandalone =
      window.matchMedia?.("(display-mode: standalone)").matches ||
      (navigator as unknown as { standalone?: boolean }).standalone === true;
    const dismissed = window.localStorage.getItem("rakhtsetu-install-dismissed") === "true";
    if (isStandalone || dismissed) return;
    installShownThisSessionRef.current = true;
    const t = window.setTimeout(() => setShowInstallModal(true), 1200);
    return () => window.clearTimeout(t);
  }, [user, profile?.onboardingCompleted, isAdminRoute]);

  const handleInstallPwa = async (): Promise<boolean> => {
    if (!installPrompt) return false;
    await installPrompt.prompt();
    const { outcome } = await installPrompt.userChoice;
    setInstallPrompt(null);
    if (outcome === "accepted") {
      emitToast("Rakhtsetu app installed!");
      return true;
    }
    return false;
  };

  // Load public CMS content immediately (works on Landing page too!)
  useEffect(() => {
    const unsubs = [
      repo.observeSiteConfig(setSiteConfig),
      repo.observeFaqs(setFaqs),
      repo.observeReviews(setReviews),
      repo.observeMedia(setMedia),
    ];
    return () => unsubs.forEach((f) => f());
  }, []);

  // Keep document title in sync with CMS
  useEffect(() => {
    if (siteConfig.appTitle) {
      document.title = `${siteConfig.appTitle} — ${siteConfig.tagline || "Blood Donation Network"}`;
    }
  }, [siteConfig.appTitle, siteConfig.tagline]);

  useEffect(() => {
    getRedirectResult(auth).catch((e: unknown) => {
      const msg = e instanceof Error ? e.message : "Google Sign-In failed.";
      if (msg.includes("unauthorized-domain")) {
        setAuthError(
          `Domain not authorized yet. Add "${window.location.hostname}" in Firebase Console → Authentication → Settings → Authorized domains.`
        );
      } else if (!msg.includes("popup-closed-by-user")) {
        setAuthError(msg);
      }
    });
    return onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
      if (!u) {
        setProfile(null);
        setProfileLoaded(false);
        setLoadError(null);
        setAdminUsers([]);
        setAdminUsersLoaded(false);
        setAdminAllRequests([]);
        setAdminReqsLoaded(false);
        setAdminReports([]);
        setAdminReportsLoaded(false);
        setAdminLogs([]);
        setRoleView("PATIENT");
        initialReqsLoadedRef.current = false;
        seenRequestIdsRef.current = new Set();
        initialNotifsLoadedRef.current = false;
        seenNotifIdsRef.current = new Set();
        adminAlertRef.current = {
          initUsers: false,
          initReqs: false,
          initReports: false,
          pendingHospUids: new Set(),
          hospStatuses: new Map(),
          reqIds: new Set(),
          openReportIds: new Set(),
        };
        if (window.location.pathname === "/admin") navigate("/");
      }
    });
  }, []);

  useEffect(() => {
    if (!user) return;
    const uid = user.uid;
    setLoadError(null);

    const onListenerErr = (err: Error) => {
      const msg = err?.message || "Connection error.";
      if (msg.includes("permission") || msg.includes("PERMISSION_DENIED")) {
        emitToast("Firestore access restricted — ensure updated firestore.rules are published.");
      } else {
        emitToast(msg);
      }
    };

    repo
      .ensureUserProfile(user.displayName || "Rakhtsetu Member", user.email || "")
      .catch((e: unknown) => {
        setLoadError(e instanceof Error ? e.message : "Could not initialize profile.");
      });

    const unsubs = [
      repo.observeProfile(
        uid,
        (p) => {
          setProfile(p);
          setProfileLoaded(true);
          setLoadError(null);
          if (p) {
            setRoleView(p.role === "ADMIN" && !isAdminAuthorized ? "PATIENT" : p.role);
            setMapCity((cur) => cur || p.city);
            setMapLat((cur) => cur || p.latitude);
            setMapLon((cur) => cur || p.longitude);
          }
        },
        (err) => setLoadError(err?.message || "Could not load your profile.")
      ),
      repo.observeActiveRequests(setActiveRequests, onListenerErr),
      repo.observeMyRequests(uid, setMyRequests, onListenerErr),
      repo.observePublicDonors(setPublicDonors, onListenerErr),
      repo.observeAllInventory(setAllInventory, onListenerErr),
      repo.observeMyInventory(uid, setMyInventory, onListenerErr),
      repo.observeBloodCamps(setBloodCamps),
      repo.observePublicHospitals(setPublicHospitals),
      repo.observeMyDonationRequests(uid, setMyDonationRequests),
      repo.observeHospitalDonationRequests(uid, setIncomingDonations),
      repo.observeNotifications(uid, setNotifications, onListenerErr),
      repo.observeDonations(uid, setDonations, onListenerErr),
      repo.observeDonorResponses(
        uid,
        (list) => {
          setAcceptedIds(new Set(list.filter((r) => r.response === "ACCEPTED").map((r) => r.requestId)));
          setDeclinedIds(new Set(list.filter((r) => r.response === "REJECTED").map((r) => r.requestId)));
        },
        onListenerErr
      ),
    ];

    if (isAdminAuthorized) {
      unsubs.push(
        repo.observeAllUsersForAdmin(
          (list) => {
            setAdminUsers(list);
            setAdminUsersLoaded(true);
          },
          onListenerErr,
          adminUsersLimit
        )
      );
      unsubs.push(
        repo.observeAllRequestsForAdmin(
          (list) => {
            setAdminAllRequests(list);
            setAdminReqsLoaded(true);
          },
          onListenerErr,
          adminRequestsLimit
        )
      );
      unsubs.push(
        repo.observeAllReportsForAdmin(
          (list) => {
            setAdminReports(list);
            setAdminReportsLoaded(true);
          },
          onListenerErr
        )
      );
      unsubs.push(repo.observeAuditLogsForAdmin(uid, setAdminLogs, onListenerErr));
      unsubs.push(repo.observeIntegrations(setIntegrations, onListenerErr));
    }

    return () => unsubs.forEach((fn) => fn());
  }, [user?.uid, isAdminAuthorized, retryKey, adminUsersLimit, adminRequestsLimit]);

  // Admin real-time alert chime + toast + OS notification for:
  // (1) Completed hospital verification submissions & resubmissions
  // (2) Brand-new blood requests
  // (3) Brand-new open fraud reports
  // Uses per-listener initialization & ID Sets so listener arrival order never drops or duplicates alerts.
  useEffect(() => {
    if (!isAdminAuthorized || !profileLoaded) return;
    const state = adminAlertRef.current;

    const notifyAdmin = (title: string, body: string) => {
      playAlertSound("admin");
      emitToast(`${title}: ${body}`);
      if ("Notification" in window && Notification.permission === "granted") {
        try {
          new Notification(title, { body, icon: "/assets/logo.png" });
        } catch {
          // ignore desktop notification errors
        }
      }
    };

    // 1. Hospital verification submissions (ONLY after onboardingCompleted === true!)
    if (!state.initUsers) {
      if (adminUsersLoaded) {
        adminUsers.forEach((u) => {
          const uid = u.userId || u.id;
          if (isPendingHospitalVerification(u)) state.pendingHospUids.add(uid);
          if (u.role === "HOSPITAL") state.hospStatuses.set(uid, getHospitalAccessStatus(u));
        });
        state.initUsers = true;
      }
    } else if (adminUsersLoaded) {
      let newPending: UserProfile | null = null;
      adminUsers.forEach((u) => {
        const uid = u.userId || u.id;
        const isPending = isPendingHospitalVerification(u);
        const prevStatus = state.hospStatuses.get(uid);
        if (isPending && (!state.pendingHospUids.has(uid) || prevStatus === "REJECTED")) {
          newPending = u;
        }
        if (isPending) state.pendingHospUids.add(uid);
        else state.pendingHospUids.delete(uid);
        if (u.role === "HOSPITAL") state.hospStatuses.set(uid, getHospitalAccessStatus(u));
      });
      if (newPending) {
        const h = newPending as UserProfile;
        notifyAdmin(
          "New Hospital Verification Request",
          `${h.displayName} (${h.city || "India"}) ne approval ke liye form submit kiya hai.`
        );
      }
    }

    // 2. New blood requests
    if (!state.initReqs) {
      if (adminReqsLoaded) {
        adminAllRequests.forEach((r) => state.reqIds.add(r.id));
        state.initReqs = true;
      }
    } else if (adminReqsLoaded) {
      const freshReq = adminAllRequests.find((r) => !state.reqIds.has(r.id));
      adminAllRequests.forEach((r) => state.reqIds.add(r.id));
      if (freshReq) {
        notifyAdmin(
          `New Blood Request: ${freshReq.bloodGroup}`,
          `${freshReq.hospitalName} (${freshReq.city}) — ${freshReq.units}u`
        );
      }
    }

    // 3. New open fraud reports
    if (!state.initReports) {
      if (adminReportsLoaded) {
        adminReports.filter((r) => r.status === "OPEN").forEach((r) => state.openReportIds.add(r.id));
        state.initReports = true;
      }
    } else if (adminReportsLoaded) {
      const freshReport = adminReports.find((r) => r.status === "OPEN" && !state.openReportIds.has(r.id));
      adminReports.filter((r) => r.status === "OPEN").forEach((r) => state.openReportIds.add(r.id));
      if (freshReport) {
        notifyAdmin("New Fraud Report", freshReport.reason || "Review in Requests Workflow.");
      }
    }
  }, [
    isAdminAuthorized,
    profileLoaded,
    adminUsers,
    adminUsersLoaded,
    adminAllRequests,
    adminReqsLoaded,
    adminReports,
    adminReportsLoaded,
  ]);

  // Silently redirect unauthorized visitors away from /admin
  useEffect(() => {
    if (authReady && isAdminRoute && !isAdminAuthorized) {
      navigate("/");
    }
  }, [authReady, isAdminRoute, isAdminAuthorized]);

  // Real-time popup + browser notification when a brand-new matching urgent request arrives
  useEffect(() => {
    if (!user || !profile) return;
    if (!initialReqsLoadedRef.current) {
      activeRequests.forEach((r) => seenRequestIdsRef.current.add(r.id));
      if (activeRequests.length > 0 || profileLoaded) initialReqsLoadedRef.current = true;
      return;
    }
    if (profile.role === "HOSPITAL") return;
    const maxRadius = siteConfig.autoExpandRadius ? 75 : 50;
    const brandNew = activeRequests.find((req) => {
      if (seenRequestIdsRef.current.has(req.id)) return false;
      if (req.userId === user.uid) return false;
      if (req.targetScope === "HOSPITAL_ONLY") return false;
      if (req.priority !== "RED_CRITICAL" && req.priority !== "ORANGE_URGENT") return false;
      if (!profile.notifyEmergency || !profile.available || !profile.bloodGroup) return false;
      const compat = compatibleDonorGroups(req.bloodGroup as BloodGroup, req.component);
      if (!compat.includes(profile.bloodGroup as BloodGroup)) return false;
      const km = haversineKm(profile.latitude, profile.longitude, req.latitude, req.longitude);
      return Number.isFinite(km) ? km <= maxRadius : profile.city.toLowerCase() === req.city.toLowerCase();
    });
    activeRequests.forEach((r) => seenRequestIdsRef.current.add(r.id));
    if (brandNew && siteConfig.emergencyPopupAlertsEnabled) {
      playAlertSound("emergency");
      setUrgentPopup(brandNew);
      if ("Notification" in window && Notification.permission === "granted") {
        new Notification(`Urgent: ${brandNew.bloodGroup} needed (${brandNew.units}u)`, {
          body: `${brandNew.hospitalName}, ${brandNew.city}`,
          icon: "/assets/logo.png",
        });
      }
    }
  }, [activeRequests, profile, user, profileLoaded, siteConfig.emergencyPopupAlertsEnabled, siteConfig.autoExpandRadius]);

  // Real-time toast + browser notification for BOTH accept/reject & admin updates arriving in inbox
  useEffect(() => {
    if (!user) return;
    if (!initialNotifsLoadedRef.current) {
      notifications.forEach((n) => seenNotifIdsRef.current.add(n.id));
      if (profileLoaded) initialNotifsLoadedRef.current = true;
      return;
    }
    const freshUnread = notifications.find((n) => !n.read && !seenNotifIdsRef.current.has(n.id));
    notifications.forEach((n) => seenNotifIdsRef.current.add(n.id));
    if (freshUnread) {
      const isUrgent = freshUnread.priority === "RED_CRITICAL" || freshUnread.priority === "ORANGE_URGENT";
      playAlertSound(isUrgent ? "emergency" : "normal");
      emitToast(`${freshUnread.title} — ${freshUnread.body}`);
      if ("Notification" in window && Notification.permission === "granted") {
        new Notification(freshUnread.title, {
          body: freshUnread.body,
          icon: "/assets/logo.png",
        });
      }
    }
  }, [notifications, user, profileLoaded]);

  useEffect(() => {
    if (!donorsModalReqId) {
      setDonorsList([]);
      return;
    }
    return repo.observeRequestAcceptances(donorsModalReqId, setDonorsList, () =>
      emitToast("Could not load responding donors.")
    );
  }, [donorsModalReqId]);

  const registeredHospitals: HospitalEntry[] = useMemo(
    () =>
      publicHospitals
        .filter((h) => h.verified)
        .map((h) => ({
          id: `reg-${h.hospitalUid || h.id}`,
          hospitalUid: h.hospitalUid || h.id,
          name: h.hospitalName,
          city: h.city,
          state: h.state || "India",
          address: h.address || h.city,
          latitude: h.latitude,
          longitude: h.longitude,
          type: "REGISTERED" as const,
          hasBloodBank: true,
          verified: true,
          source: "REGISTERED" as const,
        })),
    [publicHospitals]
  );

  const recentActiveByGroup = useMemo(() => {
    const map: Record<string, number> = {};
    myRequests
      .filter((r) => r.status === "ACTIVE")
      .forEach((r) => {
        map[r.bloodGroup] = (map[r.bloodGroup] || 0) + 1;
      });
    return map;
  }, [myRequests]);

  const countMatchingDonors = (bloodGroup: string, component: BloodComponent, lat: number, lon: number): number => {
    if (!user) return 0;
    const compat = compatibleDonorGroups(bloodGroup as BloodGroup, component);
    const radius = siteConfig.autoExpandRadius ? 75 : 60;
    return publicDonors.filter((d) => {
      if (d.donorUid === user.uid) return false;
      if (!d.available || !d.eligibleNow) return false;
      if (!compat.includes(d.bloodGroup as BloodGroup)) return false;
      const km = haversineKm(lat, lon, d.latitude, d.longitude);
      return Number.isFinite(km) && km <= radius;
    }).length;
  };

  const handleGoogleSignIn = async (mode: "PATIENT_DONOR" | "HOSPITAL") => {
    setAuthError(null);
    setEntryMode(mode);
    window.sessionStorage.setItem("rakhtsetu-entry-mode", mode);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (e: unknown) {
      const code = (e as { code?: string })?.code || "";
      const msg = e instanceof Error ? e.message : "Google Sign-In failed.";
      if (code === "auth/popup-blocked") {
        try {
          await signInWithRedirect(auth, googleProvider);
          return;
        } catch (redirectErr: unknown) {
          setAuthError(redirectErr instanceof Error ? redirectErr.message : "Redirect sign-in failed.");
          return;
        }
      }
      if (code === "auth/unauthorized-domain" || msg.includes("unauthorized-domain")) {
        setAuthError(
          `Domain not authorized yet. Add "${window.location.hostname}" in Firebase Console → Authentication → Settings → Authorized domains.`
        );
      } else if (code !== "auth/popup-closed-by-user" && !msg.includes("popup-closed-by-user")) {
        setAuthError(msg);
      }
    }
  };

  if (!authReady) {
    return (
      <MotionConfig reducedMotion="user">
        <FullPageSkeleton />
      </MotionConfig>
    );
  }

  if (!user) {
    return (
      <LanguageProvider>
        <MotionConfig reducedMotion="user">
          <LandingPage
            siteConfig={siteConfig}
            reviews={reviews}
            media={media}
            theme={theme}
            onToggleTheme={toggleTheme}
            onGoogleSignIn={handleGoogleSignIn}
            authError={authError}
          />
        </MotionConfig>
      </LanguageProvider>
    );
  }

  if (loadError && !profile) {
    return (
      <div className="container-narrow" style={{ minHeight: "100vh", display: "grid", placeItems: "center" }}>
        <div className="card stack" style={{ textAlign: "center", width: "100%" }}>
          <AlertTriangle size={34} style={{ color: "var(--action)", margin: "0 auto" }} />
          <h2>Could not load your account</h2>
          <p className="text-sm text-muted">{loadError}</p>
          <div className="row">
            <button className="btn btn-brand flex-1" onClick={() => setRetryKey((k) => k + 1)}>
              <RefreshCw size={16} /> Retry
            </button>
            <button className="btn btn-outline flex-1" onClick={() => signOut(auth)}>Sign out</button>
          </div>
        </div>
      </div>
    );
  }

  if (!profileLoaded || !profile) {
    return (
      <MotionConfig reducedMotion="user">
        <FullPageSkeleton />
      </MotionConfig>
    );
  }

  // ===== FULL-SCREEN /admin ENTERPRISE DASHBOARD (verified krishpatil1625@gmail.com ONLY) =====
  if (isAdminRoute && isAdminAuthorized) {
    return (
      <MotionConfig reducedMotion="user">
        <React.Suspense fallback={<FullPageSkeleton />}>
        <AdminDashboard
          adminEmail={user.email || "krishpatil1625@gmail.com"}
          theme={theme}
          onToggleTheme={toggleTheme}
          soundEnabled={soundEnabled}
          onToggleSound={toggleSound}
          onTestSound={() => {
            playAlertSound("admin", true);
            emitToast("Admin alert chime played!");
          }}
          onEnablePushPermission={handleEnableBrowserAlerts}
          siteConfig={siteConfig}
          integrations={integrations}
          allUsers={adminUsers}
          allRequests={adminAllRequests}
          allInventory={allInventory}
          allReports={adminReports}
          auditLogs={adminLogs}
          bloodCamps={bloodCamps}
          faqs={faqs}
          reviews={reviews}
          media={media}
          onLoadMoreUsers={() => setAdminUsersLimit((n) => n + 100)}
          onLoadMoreRequests={() => setAdminRequestsLimit((n) => n + 100)}
          onSaveCamp={async (d) => {
            try {
              await repo.createBloodCamp(d);
              emitToast("Blood camp published live!");
            } catch (e: unknown) {
              emitToast(e instanceof Error ? e.message : "Could not publish camp.");
            }
          }}
          onDeleteCamp={async (id) => {
            try {
              await repo.deleteBloodCamp(id);
              emitToast("Blood camp deleted.");
            } catch (e: unknown) {
              emitToast(e instanceof Error ? e.message : "Delete failed.");
            }
          }}
          onBackToApp={() => navigate("/")}
          onToast={emitToast}
          onSaveConfig={async (cfg) => {
            try {
              await repo.adminUpdateSiteConfig(cfg);
              emitToast("CMS & site controls published live!");
            } catch (e: unknown) {
              emitToast(e instanceof Error ? e.message : "Save failed.");
            }
          }}
          onSaveIntegrations={async (cfg) => {
            try {
              await repo.adminSaveIntegrations(cfg);
              emitToast("Integrations saved!");
            } catch (e: unknown) {
              emitToast(e instanceof Error ? e.message : "Save failed.");
            }
          }}
          onCreateUser={async (d) => {
            try {
              await repo.adminCreateUser(d);
              emitToast("User added!");
            } catch (e: unknown) {
              emitToast(e instanceof Error ? e.message : "Create failed.");
              throw e;
            }
          }}
          onEditUser={async (uid, d) => {
            try {
              await repo.adminUpdateUserProfile(uid, d);
              emitToast("User updated!");
            } catch (e: unknown) {
              emitToast(e instanceof Error ? e.message : "Update failed.");
              throw e;
            }
          }}
          onUpdateUserAccess={async (uid, r, ver, susp) => {
            try {
              await repo.adminUpdateUserAccess(uid, r, ver, susp);
              emitToast("Account updated.");
            } catch (e: unknown) {
              emitToast(e instanceof Error ? e.message : "Update failed.");
            }
          }}
          onReviewHospital={async (uid, status, adminNote) => {
            try {
              await repo.adminReviewHospitalVerification(uid, status, adminNote);
              emitToast(
                status === "APPROVED"
                  ? "Hospital verified & notified! Access unlocked."
                  : "Hospital verification rejected & notified."
              );
            } catch (e: unknown) {
              emitToast(e instanceof Error ? e.message : "Review failed.");
            }
          }}
          onDeleteUser={async (uid) => {
            try {
              await repo.adminDeleteUser(uid);
              emitToast("User deleted.");
            } catch (e: unknown) {
              emitToast(e instanceof Error ? e.message : "Delete failed.");
            }
          }}
          onBulkDelete={async (col, ids) => {
            try {
              await repo.adminBulkDelete(col, ids);
              emitToast(`Deleted ${ids.length} records.`);
            } catch (e: unknown) {
              emitToast(e instanceof Error ? e.message : "Bulk delete failed.");
            }
          }}
          onAddInventory={async (d) => {
            try {
              await repo.addHospitalInventory(d);
              emitToast("Inventory record added!");
            } catch (e: unknown) {
              emitToast(e instanceof Error ? e.message : "Add failed.");
            }
          }}
          onAdjustInventory={async (id, cur, delta) => {
            try {
              await repo.updateInventoryUnits(id, cur + delta);
            } catch (e: unknown) {
              emitToast(e instanceof Error ? e.message : "Update failed.");
            }
          }}
          onVerifyInventory={async (id, ver) => {
            try {
              await repo.adminVerifyInventory(id, ver);
              emitToast(ver ? "Verified!" : "Unverified.");
            } catch (e: unknown) {
              emitToast(e instanceof Error ? e.message : "Update failed.");
            }
          }}
          onDeleteInventory={async (id) => {
            try {
              await repo.adminDeleteInventory(id);
              emitToast("Deleted.");
            } catch (e: unknown) {
              emitToast(e instanceof Error ? e.message : "Delete failed.");
            }
          }}
          onBulkImportInventory={async (rows) => {
            try {
              await repo.adminBulkImportInventory(rows);
            } catch (e: unknown) {
              emitToast(e instanceof Error ? e.message : "Import failed.");
              throw e;
            }
          }}
          onUpdateRequestDetails={async (id, updates, requesterUid) => {
            try {
              await repo.adminUpdateRequestDetails(id, updates, requesterUid);
              emitToast("Request updated & requester notified.");
            } catch (e: unknown) {
              emitToast(e instanceof Error ? e.message : "Update failed.");
            }
          }}
          onDeleteRequest={async (id) => {
            try {
              await repo.adminDeleteRequest(id);
              emitToast("Request deleted.");
            } catch (e: unknown) {
              emitToast(e instanceof Error ? e.message : "Delete failed.");
            }
          }}
          onUpdateReportStatus={async (path, status) => {
            try {
              await repo.adminUpdateReportStatus(path, status);
              emitToast(`Report marked ${status}.`);
            } catch (e: unknown) {
              emitToast(e instanceof Error ? e.message : "Update failed.");
            }
          }}
          onSaveFaq={async (d, id) => {
            try {
              await repo.adminSaveFaq(d, id);
              emitToast(id ? "FAQ updated." : "FAQ published!");
            } catch (e: unknown) {
              emitToast(e instanceof Error ? e.message : "Save failed.");
            }
          }}
          onDeleteFaq={async (id) => {
            try {
              await repo.adminDeleteFaq(id);
              emitToast("FAQ deleted.");
            } catch (e: unknown) {
              emitToast(e instanceof Error ? e.message : "Delete failed.");
            }
          }}
          onSaveReview={async (d) => {
            try {
              await repo.adminSaveReview(d);
              emitToast("Review added!");
            } catch (e: unknown) {
              emitToast(e instanceof Error ? e.message : "Save failed.");
            }
          }}
          onUpdateReview={async (id, u) => {
            try {
              await repo.adminUpdateReview(id, u);
              emitToast("Review updated.");
            } catch (e: unknown) {
              emitToast(e instanceof Error ? e.message : "Update failed.");
            }
          }}
          onDeleteReview={async (id) => {
            try {
              await repo.adminDeleteReview(id);
              emitToast("Review deleted.");
            } catch (e: unknown) {
              emitToast(e instanceof Error ? e.message : "Delete failed.");
            }
          }}
          onSaveMedia={async (d) => {
            try {
              await repo.adminSaveMedia(d);
              emitToast("Media published!");
            } catch (e: unknown) {
              emitToast(e instanceof Error ? e.message : "Save failed.");
            }
          }}
          onDeleteMedia={async (id) => {
            try {
              await repo.adminDeleteMedia(id);
              emitToast("Media deleted.");
            } catch (e: unknown) {
              emitToast(e instanceof Error ? e.message : "Delete failed.");
            }
          }}
        />
        </React.Suspense>
        {toast && <div className="toast">{toast}</div>}
      </MotionConfig>
    );
  }

  // Block brand-new registrations when Admin turns Public Registration OFF
  if (!profile.onboardingCompleted && !siteConfig.allowPublicRegistration && !isAdminAuthorized) {
    return (
      <div className="container-narrow" style={{ minHeight: "100vh", display: "grid", placeItems: "center" }}>
        <div className="card stack" style={{ textAlign: "center" }}>
          <h2>Registrations Currently Paused</h2>
          <p className="text-sm text-muted">New sign-ups are temporarily disabled by the platform administrator. Please check back later.</p>
          <button className="btn btn-outline btn-full" onClick={() => signOut(auth)}>Sign out</button>
        </div>
      </div>
    );
  }

  if (!profile.onboardingCompleted && !isAdminAuthorized) {
    return (
      <>
        <OnboardingPage
          profile={profile}
          roleHint={entryMode === "HOSPITAL" ? "HOSPITAL" : "PATIENT"}
          allowHospitalRegistration={siteConfig.allowHospitalRegistration}
          busy={busy}
          onToast={emitToast}
          onComplete={async (data) => {
            setBusy(true);
            try {
              await repo.updateUserProfile({
                ...data,
                available: data.role === "DONOR",
                onboardingCompleted: true,
                notifyEmergency: true,
                notifySms: false,
              });
              setRoleView(data.role);
              window.sessionStorage.removeItem("rakhtsetu-entry-mode");
              emitToast(`Welcome to ${siteConfig.appTitle || "Rakhtsetu"}!`);
            } catch (e: unknown) {
              emitToast(e instanceof Error ? e.message : "Could not save profile.");
            } finally {
              setBusy(false);
            }
          }}
        />
        {toast && <div className="toast">{toast}</div>}
      </>
    );
  }

  // Gate unverified hospitals until Admin approves their account
  if (profile.role === "HOSPITAL" && !isAdminAuthorized && getHospitalAccessStatus(profile) !== "APPROVED") {
    return (
      <>
        <HospitalPendingPage
          profile={profile}
          theme={theme}
          onToggleTheme={toggleTheme}
          onResubmit={async (data) => {
            try {
              await repo.updateUserProfile({
                displayName: profile.displayName,
                phone: data.phone,
                role: "HOSPITAL",
                bloodGroup: "",
                biologicalSex: "UNSET",
                city: profile.city,
                latitude: profile.latitude,
                longitude: profile.longitude,
                available: false,
                lastDonationDateMillis: 0,
                lastDonationComponent: "",
                onboardingCompleted: true,
                notifyEmergency: true,
                notifySms: false,
                hospitalAddress: data.hospitalAddress,
                hospitalLicense: data.hospitalLicense,
              });
              emitToast("Verification details updated! Waiting for Admin approval.");
            } catch (e: unknown) {
              emitToast(e instanceof Error ? e.message : "Could not update details.");
            }
          }}
          onSignOut={async () => {
            await signOut(auth);
          }}
        />
        {toast && <div className="toast">{toast}</div>}
      </>
    );
  }

  const unread = notifications.filter((n) => !n.read).length;

  const navItems: { id: Tab; label: string; icon: React.ReactNode }[] = [
    { id: "home", label: siteConfig.navHomeLabel || "Home", icon: <Home size={20} /> },
    ...(siteConfig.showMapTab ? [{ id: "map" as Tab, label: siteConfig.navMapLabel || "Map", icon: <MapPin size={20} /> }] : []),
    ...(siteConfig.showHelpTab ? [{ id: "help" as Tab, label: siteConfig.navHelpLabel || "Help", icon: <HelpCircle size={20} /> }] : []),
    { id: "profile", label: siteConfig.navProfileLabel || "Profile", icon: <UserIcon size={20} /> },
  ];

  return (
    <LanguageProvider>
    <MotionConfig reducedMotion="user">
    <div className="app-shell authed">
      <aside className="side-nav">
        <div className="side-nav-brand">
          <img src={siteConfig.logoUrl || "/assets/logo.png"} alt={siteConfig.appTitle || "Rakhtsetu"} />
          <div>
            <div className="font-display fw-bold" style={{ color: "var(--brand)", fontSize: 18 }}>
              {siteConfig.appTitle || "Rakhtsetu"}
            </div>
            <div className="text-xs text-muted">
              {roleView === "HOSPITAL" ? "Verified Blood Bank" : profile.bloodGroup || "India"}
            </div>
          </div>
        </div>
        {navItems.map((n) => (
          <button key={n.id} className={`side-nav-btn ${tab === n.id ? "active" : ""}`} onClick={() => setTab(n.id)}>
            {n.icon}
            <span>{n.label}</span>
            {n.id === "profile" && unread > 0 && <span className="badge-count">{unread}</span>}
          </button>
        ))}
        <div style={{ marginTop: "auto", paddingTop: 12, borderTop: "1px solid var(--outline)", display: "flex", flexDirection: "column", gap: 8 }}>
          <button
            className="btn btn-outline btn-sm btn-full"
            onClick={() => setShowInstallModal(true)}
          >
            Install App / APK
          </button>
          <div className="row-between" style={{ padding: "0 4px" }}>
            <span className="text-xs text-muted fw-bold">Theme</span>
            <ThemeToggle theme={theme} onToggle={toggleTheme} />
          </div>
        </div>
      </aside>

      <main className="flex-1">
        <AnimatePresence mode="wait">
        {tab === "home" && (
          <PageTransition routeKey="home">
          <HomePage
            role={roleView}
            profile={profile}
            currentUid={user.uid}
            isAdminAuthorized={isAdminAuthorized}
            siteConfig={siteConfig}
            theme={theme}
            onToggleTheme={toggleTheme}
            soundEnabled={soundEnabled}
            onToggleSound={toggleSound}
            onEnablePushPermission={handleEnableBrowserAlerts}
            activeRequests={activeRequests}
            myRequests={myRequests}
            allInventory={allInventory}
            myInventory={myInventory}
            bloodCamps={bloodCamps}
            myDonationRequests={myDonationRequests}
            incomingDonations={incomingDonations}
            acceptedIds={acceptedIds}
            declinedIds={declinedIds}
            onOpenAdminDashboard={() => navigate("/admin")}
            onOpenCreateRequest={() => {
              setPreselectedHospital(null);
              setShowCreateReq(true);
            }}
            onOpenDonateBlood={() => {
              if (roleView === "HOSPITAL") return;
              setPreselectedHospital(null);
              setShowDonateModal(true);
            }}
            onOpenMap={() => setTab("map")}
            onDeleteCamp={async (campId) => {
              try {
                await repo.deleteBloodCamp(campId);
                emitToast("Blood camp removed.");
              } catch (e: unknown) {
                emitToast(e instanceof Error ? e.message : "Could not remove camp.");
              }
            }}
            onCreateCamp={async (data) => {
              try {
                await repo.createBloodCamp(data);
                emitToast("Blood camp published live!");
              } catch (e: unknown) {
                emitToast(e instanceof Error ? e.message : "Could not publish blood camp.");
              }
            }}
            onToggleCampRsvp={async (campId, joined) => {
              try {
                await repo.toggleCampRsvp(campId, joined);
                emitToast(joined ? "RSVP cancelled." : "You're registered for the camp!");
              } catch (e: unknown) {
                emitToast(e instanceof Error ? e.message : "Could not update RSVP.");
              }
            }}
            onAcceptRequest={async (req) => {
              try {
                await repo.acceptBloodRequest(req, profile);
                emitToast("Accepted! Tap Call to reach the requester or open Directions.");
              } catch (e: unknown) {
                emitToast(e instanceof Error ? e.message : "Could not accept request.");
              }
            }}
            onDeclineRequest={async (req) => {
              try {
                await repo.declineBloodRequest(req, profile.displayName);
                emitToast("Request dismissed & requester notified.");
              } catch (e: unknown) {
                emitToast(e instanceof Error ? e.message : "Could not dismiss request.");
              }
            }}
            onHospitalRespondRequest={async (req, response, note) => {
              try {
                const res = await repo.hospitalRespondToPatientRequest(req, profile, response, note, myInventory);
                emitToast(
                  response === "ACCEPTED"
                    ? res.deductedUnits > 0
                      ? `Confirmed! -${res.deductedUnits}u deducted from storage & patient notified with your phone.`
                      : "Patient notified: Blood confirmed at your hospital!"
                    : "Marked out of stock & nearby donors alerted!"
                );
              } catch (e: unknown) {
                emitToast(e instanceof Error ? e.message : "Could not update request.");
              }
            }}
            onHospitalRespondDonation={async (dr, status, note) => {
              try {
                await repo.hospitalRespondToDonation(dr, status, note);
                emitToast(
                  status === "ACCEPTED"
                    ? "Donor accepted & notified (Aa sakte ho)!"
                    : "Donation request declined & donor notified."
                );
              } catch (e: unknown) {
                emitToast(e instanceof Error ? e.message : "Could not update donation request.");
              }
            }}
            onHospitalCompleteDonation={async (dr) => {
              try {
                await repo.hospitalCompleteDonationAndStore(dr, profile, myInventory);
                emitToast(`Donation completed! +${dr.units}u ${dr.bloodGroup} added to blood storage.`);
              } catch (e: unknown) {
                emitToast(e instanceof Error ? e.message : "Could not complete donation.");
              }
            }}
            onCancelDonationRequest={async (id) => {
              try {
                await repo.cancelDonationRequest(id);
                emitToast("Donation request cancelled.");
              } catch (e: unknown) {
                emitToast(e instanceof Error ? e.message : "Could not cancel request.");
              }
            }}
            onUpdateRequestStatus={async (id, status) => {
              try {
                await repo.updateRequestStatus(id, status);
                emitToast(`Marked as ${status}.`);
              } catch (e: unknown) {
                emitToast(e instanceof Error ? e.message : "Update failed.");
              }
            }}
            onReportRequest={async (id, reason) => {
              try {
                await repo.submitFraudReport(id, reason);
                emitToast("Report submitted for review.");
              } catch (e: unknown) {
                emitToast(e instanceof Error ? e.message : "Report failed.");
              }
            }}
            onViewDonors={(reqId) => setDonorsModalReqId(reqId)}
            donorsModalReqId={donorsModalReqId}
            donorsList={donorsList}
            onCloseDonorsModal={() => setDonorsModalReqId(null)}
            onAddInventory={async (data) => {
              try {
                await repo.addHospitalInventory(data);
                emitToast("Stock saved.");
              } catch (e: unknown) {
                emitToast(e instanceof Error ? e.message : "Could not save stock.");
              }
            }}
            onToast={emitToast}
            onAdjustInventory={async (id, cur, delta) => {
              try {
                await repo.updateInventoryUnits(id, cur + delta);
              } catch (e: unknown) {
                emitToast(e instanceof Error ? e.message : "Could not update units.");
              }
            }}
            onShortageAlert={async (inv) => {
              if ((profile.phone || "").replace(/\D/g, "").length < 10) {
                emitToast("Add a 10-digit hospital phone in Profile first.");
                return;
              }
              try {
                const matched = countMatchingDonors(inv.bloodGroup, inv.component, inv.latitude, inv.longitude);
                await repo.createBloodRequest({
                  requesterName: inv.hospitalName,
                  requesterPhone: profile.phone,
                  bloodGroup: inv.bloodGroup,
                  component: inv.component,
                  units: 2,
                  hospitalName: inv.hospitalName,
                  city: inv.city,
                  latitude: inv.latitude,
                  longitude: inv.longitude,
                  priority: "RED_CRITICAL",
                  notes: `Urgent shortage: ${inv.unitsAvailable} unit(s) remaining.`,
                  fraudScore: 5,
                  fraudFlags: [],
                  matchedDonorCount: matched,
                });
                emitToast(`Shortage alert live! ${matched} compatible donor(s) nearby.`);
              } catch (e: unknown) {
                emitToast(e instanceof Error ? e.message : "Could not post alert.");
              }
            }}
          />
          </PageTransition>
        )}

        {tab === "map" && (
          <PageTransition routeKey="map">
          <React.Suspense fallback={<FullPageSkeleton />}>
          <MapPage
            role={roleView}
            currentUid={user.uid}
            city={mapCity || profile.city}
            lat={mapLat || profile.latitude}
            lon={mapLon || profile.longitude}
            requests={activeRequests}
            donors={publicDonors}
            inventory={allInventory}
            registeredHospitals={registeredHospitals}
            onRequestFromHospital={(h) => {
              setPreselectedHospital(h);
              setShowCreateReq(true);
            }}
            onDonateToHospital={(h) => {
              if (roleView === "HOSPITAL") return;
              setPreselectedHospital(h);
              setShowDonateModal(true);
            }}
            onCityChange={(c, la, lo) => {
              setMapCity(c);
              setMapLat(la);
              setMapLon(lo);
            }}
            onToast={emitToast}
          />
          </React.Suspense>
          </PageTransition>
        )}

        {tab === "help" && (
          <PageTransition routeKey="help">
            <HelpPage faqs={faqs} />
          </PageTransition>
        )}

        {tab === "profile" && (
          <PageTransition routeKey="profile">
          <ProfilePage
            profile={profile}
            notifications={notifications}
            myRequests={myRequests}
            myDonationRequests={myDonationRequests}
            donations={donations}
            busy={busy}
            onToast={emitToast}
            onSaveProfile={async (data) => {
              setBusy(true);
              try {
                await repo.updateUserProfile(data);
                emitToast("Profile saved.");
              } catch (e: unknown) {
                emitToast(e instanceof Error ? e.message : "Could not save profile.");
              } finally {
                setBusy(false);
              }
            }}
            onMarkRead={async (id) => {
              try {
                await repo.markNotificationRead(id);
              } catch {
                // ignore
              }
            }}
            onAddDonation={async (data) => {
              try {
                await repo.addDonationLog(data);
                emitToast("Donation logged.");
              } catch (e: unknown) {
                emitToast(e instanceof Error ? e.message : "Could not log donation.");
              }
            }}
            onSignOut={async () => {
              await signOut(auth);
            }}
            onDeleteAccount={async () => {
              await repo.deleteMyAccountData();
              emitToast("Account and personal data permanently erased.");
            }}
          />
          </PageTransition>
        )}
        </AnimatePresence>
      </main>

      <nav className="bottom-nav">
        {navItems.map((n) => (
          <button key={n.id} className={`bottom-nav-btn ${tab === n.id ? "active" : ""}`} onClick={() => setTab(n.id)}>
            {n.icon}
            <span>{n.label}</span>
            {n.id === "profile" && unread > 0 && <span className="badge-count">{unread}</span>}
          </button>
        ))}
      </nav>

      <AnimatePresence>
      {showCreateReq && (
        <CreateRequestModal
          key="create-req-modal"
          defaultCity={profile.city}
          defaultLat={profile.latitude}
          defaultLon={profile.longitude}
          defaultPhone={profile.phone}
          defaultHospitalName={roleView === "HOSPITAL" ? profile.displayName : ""}
          isHospitalRequester={roleView === "HOSPITAL"}
          currentUid={user.uid}
          preselectedHospital={preselectedHospital}
          registeredHospitals={registeredHospitals}
          recentActiveByGroup={recentActiveByGroup}
          busy={busy}
          onClose={() => {
            setShowCreateReq(false);
            setPreselectedHospital(null);
          }}
          onToast={emitToast}
          onSubmit={async (data) => {
            setBusy(true);
            try {
              const matched = countMatchingDonors(data.bloodGroup, data.component, data.latitude, data.longitude);
              await repo.createBloodRequest({
                ...data,
                requesterName: profile.displayName || user.displayName || "Requester",
                matchedDonorCount: matched,
              });
              setShowCreateReq(false);
              setPreselectedHospital(null);
              emitToast(
                data.targetHospitalUid && data.targetScope === "BOTH"
                  ? `Sent to ${data.hospitalName} & ${matched} nearby donor(s)!`
                  : data.targetHospitalUid && data.targetScope === "HOSPITAL_ONLY"
                  ? `Direct request sent to ${data.hospitalName}!`
                  : `Request live! ${matched} compatible donor(s) listed nearby.`
              );
            } catch (e: unknown) {
              emitToast(e instanceof Error ? e.message : "Could not post request.");
              throw e;
            } finally {
              setBusy(false);
            }
          }}
        />
      )}

      {showDonateModal && roleView !== "HOSPITAL" && (
        <DonateBloodModal
          key="donate-modal"
          profile={profile}
          preselectedHospital={preselectedHospital}
          registeredHospitals={registeredHospitals}
          busy={busy}
          onClose={() => {
            setShowDonateModal(false);
            setPreselectedHospital(null);
          }}
          onToast={emitToast}
          onSubmit={async (data) => {
            setBusy(true);
            try {
              await repo.createDonationRequest(data);
              setShowDonateModal(false);
              setPreselectedHospital(null);
              emitToast(
                data.targetHospitalUid
                  ? `Donation request sent to ${data.hospitalName}! Wait for hospital acceptance.`
                  : `Donation slot saved for ${data.hospitalName}.`
              );
            } catch (e: unknown) {
              emitToast(e instanceof Error ? e.message : "Could not send donation request.");
              throw e;
            } finally {
              setBusy(false);
            }
          }}
        />
      )}

      {urgentPopup && (
        <ModalShell key="urgent-popup" onClose={() => setUrgentPopup(null)} maxWidth={420}>
            <div className="row">
              <BloodDrop group={urgentPopup.bloodGroup} size={48} celebrate />
              <div>
                <span className="badge badge-critical">{urgentPopup.priority === "RED_CRITICAL" ? "Critical" : "Urgent"}</span>
                <h3>Urgent blood needed nearby</h3>
              </div>
            </div>
            <p className="text-sm">
              <strong>{urgentPopup.units} unit(s)</strong> of <strong>{urgentPopup.bloodGroup}</strong> needed at{" "}
              <strong>{urgentPopup.hospitalName}</strong>, {urgentPopup.city}.
            </p>
            <div className="row">
              <a
                className="btn btn-outline flex-1"
                href={`https://www.google.com/maps/search/?api=1&query=${urgentPopup.latitude},${urgentPopup.longitude}`}
                target="_blank"
                rel="noreferrer"
              >
                <Navigation size={16} /> Directions
              </a>
              <button
                className="btn btn-safe flex-1"
                onClick={async () => {
                  const target = urgentPopup;
                  setUrgentPopup(null);
                  try {
                    await repo.acceptBloodRequest(target, profile);
                    emitToast("Accepted! You can now call the requester.");
                  } catch (e: unknown) {
                    emitToast(e instanceof Error ? e.message : "Could not accept request.");
                  }
                }}
              >
                Main de sakta hoon
              </button>
            </div>
            <button className="btn btn-ghost btn-full" onClick={() => setUrgentPopup(null)}>Close</button>
        </ModalShell>
      )}
      {showInstallModal && (
        <InstallAppModal
          key="install-app-modal"
          appTitle={siteConfig.appTitle || "Rakhtsetu"}
          apkDownloadUrl={siteConfig.apkDownloadUrl}
          installPrompt={installPrompt}
          onInstallPwa={handleInstallPwa}
          onClose={(dontShowAgain) => {
            if (dontShowAgain) {
              window.localStorage.setItem("rakhtsetu-install-dismissed", "true");
            }
            setShowInstallModal(false);
          }}
        />
      )}
      </AnimatePresence>

      <AnimatePresence>
      {toast && (
        <motion.div
          key={toast}
          className="toast"
          variants={toastVariants}
          initial="initial"
          animate="animate"
          exit="exit"
        >
          {toast}
        </motion.div>
      )}
      </AnimatePresence>
    </div>
    </MotionConfig>
    </LanguageProvider>
  );
}
export default App;
