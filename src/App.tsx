import React, { useState, useEffect, useCallback, Suspense, lazy } from 'react';
import {
  Language,
  ViewMode,
  InvestmentPlan,
  AppRules,
  UserProfile,
  CompanyProfile,
} from './types';
import { getStoredPlans, saveStoredPlans, sanitizePlans } from './utils/plansStorage';
import { getStoredRules, saveStoredRules } from './utils/rulesStorage';
import { getStoredCompanyProfile, saveStoredCompanyProfile } from './utils/companyStorage';
import { saveStoredLiveConfig } from './utils/liveConfigStorage';
import { apiFetch } from './utils/apiConfig';

const LoginPage = lazy(() =>
  import('./components/LoginPage').then((m) => ({ default: m.LoginPage }))
);

const CorporateWebsite = lazy(() =>
  import('./components/CorporateWebsite').then((m) => ({ default: m.CorporateWebsite }))
);
const PortalWorkspace = lazy(() =>
  import('./components/PortalWorkspace').then((m) => ({ default: m.PortalWorkspace }))
);
const YouTubePromoStudioModal = lazy(() =>
  import('./components/YouTubePromoStudioModal').then((m) => ({ default: m.YouTubePromoStudioModal }))
);
const SocialMediaHubModal = lazy(() =>
  import('./components/SocialMediaHubModal').then((m) => ({ default: m.SocialMediaHubModal }))
);


const AUTH_SESSION_KEY = 'gcap_active_session_v1';
const LAST_ACTIVE_TS_KEY = 'gcap_last_active_ts';
const INACTIVITY_TIMEOUT_MS = 3 * 60 * 1000;

function clearStoredAuthSession() {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(AUTH_SESSION_KEY);
    localStorage.removeItem(LAST_ACTIVE_TS_KEY);
    sessionStorage.removeItem(AUTH_SESSION_KEY);
  } catch {}
}

function readInitialUserSession(): UserProfile | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(AUTH_SESSION_KEY);
    if (!raw) return null;
    const lastTsRaw = localStorage.getItem(LAST_ACTIVE_TS_KEY);
    if (lastTsRaw) {
      const lastTs = parseInt(lastTsRaw, 10);
      if (!Number.isNaN(lastTs) && Date.now() - lastTs >= INACTIVITY_TIMEOUT_MS) {
        clearStoredAuthSession();
        return null;
      }
    }
    const parsed = JSON.parse(raw) as UserProfile;
    if (!parsed || parsed.status === 'PENDING_APPROVAL') {
      clearStoredAuthSession();
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

const PageLoader = () => (
  <div className="min-h-screen bg-[#020617] flex flex-col items-center justify-center gap-3 text-slate-400">
    <div className="w-10 h-10 rounded-full border-4 border-emerald-500/20 border-t-emerald-500 animate-spin" />
    <span className="text-xs font-bold tracking-wider uppercase text-emerald-400/90">GCap Capital...</span>
  </div>
);

export default function App() {
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(() => readInitialUserSession());
  const [language, setLanguage] = useState<Language>('hi');
  const [viewMode, setViewMode] = useState<ViewMode>(() =>
    typeof window !== 'undefined' && window.innerWidth < 768 ? 'android' : 'web'
  );

  const [plans, setPlans] = useState<InvestmentPlan[]>(() => getStoredPlans());
  const [rules, setRules] = useState<AppRules | null>(() => getStoredRules());
  const [companyProfile, setCompanyProfile] = useState<CompanyProfile>(() => getStoredCompanyProfile());

  const [isYouTubeStudioOpen, setIsYouTubeStudioOpen] = useState<boolean>(false);
  const [isSocialHubOpen, setIsSocialHubOpen] = useState<boolean>(false);


  const [isWebsiteRoute, setIsWebsiteRoute] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    const path = window.location.pathname.toLowerCase();
    const search = window.location.search.toLowerCase();
    const hash = window.location.hash.toLowerCase();
    if (
      path === '/app' ||
      path.startsWith('/app/') ||
      search.includes('view=app') ||
      hash.includes('app')
    ) {
      return false;
    }
    return true;
  });

  useEffect(() => {
    const handleAutoLayoutResize = () => {
      setViewMode(window.innerWidth < 768 ? 'android' : 'web');
    };
    window.addEventListener('resize', handleAutoLayoutResize);
    return () => window.removeEventListener('resize', handleAutoLayoutResize);
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      const path = window.location.pathname.toLowerCase();
      const search = window.location.search.toLowerCase();
      const hash = window.location.hash.toLowerCase();
      const isApp =
        path === '/app' ||
        path.startsWith('/app/') ||
        search.includes('view=app') ||
        hash.includes('app');
      setIsWebsiteRoute(!isApp);
    };
    window.addEventListener('popstate', handlePopState);
    const handleStorageSync = (e: StorageEvent) => {
      if (e.key === AUTH_SESSION_KEY) {
        setCurrentUser(readInitialUserSession());
      }
    };
    window.addEventListener('storage', handleStorageSync);
    return () => {
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('storage', handleStorageSync);
    };
  }, []);

  // Lightweight public config sync only when Website or App-level modals are active
  useEffect(() => {
    if (!isWebsiteRoute && !isYouTubeStudioOpen && !isSocialHubOpen) return;
    let cancelled = false;
    const syncPublicConfig = async () => {
      try {
        const res = await apiFetch(`/api/central/state?role=USER&t=${Date.now()}`, {
          headers: { 'Cache-Control': 'no-cache' },
        });
        if (!res.ok || cancelled) return;
        const state = await res.json().catch(() => null);
        if (!state || !state.success || cancelled) return;
        if (Array.isArray(state.plans) && state.plans.length > 0) {
          const { sanitized, changed } = sanitizePlans(state.plans);
          setPlans(sanitized);
          saveStoredPlans(sanitized, changed, changed);
        }
        if (state.rules) {
          setRules(state.rules);
          saveStoredRules(state.rules);
        }
        if (state.companyProfile) {
          setCompanyProfile(state.companyProfile);
          saveStoredCompanyProfile(state.companyProfile);
        }
        if (state.liveConfig) {
          saveStoredLiveConfig(state.liveConfig);
        }
      } catch {
        // Offline / localStorage fallback already loaded
      }
    };
    syncPublicConfig();
    return () => {
      cancelled = true;
    };
  }, [isWebsiteRoute, isYouTubeStudioOpen, isSocialHubOpen]);

  const navigateToWebsite = useCallback(() => {
    if (typeof window !== 'undefined') {
      try {
        window.history.pushState({}, '', '/');
      } catch {}
      try {
        window.scrollTo({ top: 0, behavior: 'auto' });
      } catch {}
    }
    setIsWebsiteRoute(true);
  }, []);

  const navigateToApp = useCallback(() => {
    const activeSession = readInitialUserSession();
    setCurrentUser(activeSession);
    if (typeof window !== 'undefined') {
      try {
        window.history.pushState({}, '', '/app');
      } catch {}
      try {
        window.scrollTo({ top: 0, behavior: 'auto' });
      } catch {}
    }
    setIsWebsiteRoute(false);
  }, []);

  const handleOpenLoginFromWebsite = useCallback(() => {
    const activeSession = readInitialUserSession();
    setCurrentUser(activeSession);
    if (typeof window !== 'undefined') {
      try {
        window.history.pushState({}, '', '/app');
      } catch {}
      try {
        window.scrollTo({ top: 0, behavior: 'auto' });
      } catch {}
    }
    setIsWebsiteRoute(false);
  }, []);

  if (isWebsiteRoute) {
    return (
      <>
        <Suspense fallback={<PageLoader />}>
          <CorporateWebsite
            companyProfile={companyProfile}
            plans={plans}
            language={language}
            onLaunchApp={navigateToApp}
            onOpenLogin={handleOpenLoginFromWebsite}
            onOpenRegister={handleOpenLoginFromWebsite}
            onOpenYouTubeStudio={() => setIsYouTubeStudioOpen(true)}
            onOpenSocialHub={() => setIsSocialHubOpen(true)}

          />
        </Suspense>
        <Suspense fallback={null}>
          {isYouTubeStudioOpen && (
            <YouTubePromoStudioModal
              isOpen={isYouTubeStudioOpen}
              onClose={() => setIsYouTubeStudioOpen(false)}
              language={language}
              companyProfile={companyProfile}
              rules={rules}
            />
          )}
          {isSocialHubOpen && (
            <SocialMediaHubModal
              isOpen={isSocialHubOpen}
              onClose={() => setIsSocialHubOpen(false)}
              language={language}
              companyProfile={companyProfile}
              currentUser={currentUser}
              onOpenYouTubeStudio={() => setIsYouTubeStudioOpen(true)}
              onSaveProfileSuccess={() => setCompanyProfile(getStoredCompanyProfile())}
            />
          )}

        </Suspense>
      </>
    );
  }

  if (!currentUser) {
    return (
      <>
        <Suspense fallback={<PageLoader />}>
          <LoginPage
            onLoginSuccess={(user) => {
              if (user?.status === 'PENDING_APPROVAL') {
                clearStoredAuthSession();
                return;
              }
              try {
                localStorage.setItem(LAST_ACTIVE_TS_KEY, String(Date.now()));
                localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(user));
              } catch {}
              setCurrentUser(user);
              setIsWebsiteRoute(false);
              if (typeof window !== 'undefined') {
                try {
                  window.scrollTo({ top: 0, behavior: 'auto' });
                } catch {}
              }
            }}
            language={language}
            onLanguageChange={setLanguage}
            viewMode={viewMode}
            onViewModeChange={setViewMode}
            onOpenWebsite={navigateToWebsite}
            onOpenYouTubeStudio={() => setIsYouTubeStudioOpen(true)}
          />
        </Suspense>
        <Suspense fallback={null}>
          {isYouTubeStudioOpen && (
            <YouTubePromoStudioModal
              isOpen={isYouTubeStudioOpen}
              onClose={() => setIsYouTubeStudioOpen(false)}
              language={language}
              companyProfile={companyProfile}
              rules={rules}
            />
          )}
        </Suspense>
      </>
    );
  }

  return (
    <Suspense fallback={<PageLoader />}>
      <PortalWorkspace
        key={currentUser.id}
        initialUser={currentUser}
        language={language}
        onLanguageChange={setLanguage}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        onLoggedOut={() => {
          clearStoredAuthSession();
          setCurrentUser(null);
          navigateToWebsite();
        }}
        onSessionExpired={() => {
          clearStoredAuthSession();
          setCurrentUser(null);
          setIsWebsiteRoute(false);
        }}
        onNavigateToWebsite={navigateToWebsite}
      />
    </Suspense>
  );
}
