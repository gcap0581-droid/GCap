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

import { LoginPage } from './components/LoginPage';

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

function readInitialUserSession(): UserProfile | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(AUTH_SESSION_KEY);
    return raw ? (JSON.parse(raw) as UserProfile) : null;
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
    if (typeof window === 'undefined') return false;
    const path = window.location.pathname.toLowerCase();
    const search = window.location.search.toLowerCase();
    const hash = window.location.hash.toLowerCase();
    if (path === '/app' || search.includes('view=app') || hash.includes('app')) {
      return false;
    }
    return (
      path === '/website' ||
      path === '/home' ||
      path === '/site' ||
      search.includes('view=website') ||
      search.includes('page=website') ||
      hash.includes('website')
    );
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
      setIsWebsiteRoute(
        path === '/website' ||
        path === '/home' ||
        path === '/site' ||
        search.includes('view=website') ||
        search.includes('page=website') ||
        hash.includes('website')
      );
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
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
        window.history.pushState({}, '', '/website');
      } catch {}
    }
    setIsWebsiteRoute(true);
  }, []);

  const navigateToApp = useCallback(() => {
    if (typeof window !== 'undefined') {
      try {
        window.history.pushState({}, '', '/');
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
            onOpenLogin={navigateToApp}
            onOpenRegister={navigateToApp}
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
            onLoginSuccess={(user) => setCurrentUser(user)}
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
        initialUser={currentUser}
        language={language}
        onLanguageChange={setLanguage}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        onLoggedOut={() => setCurrentUser(null)}
        onNavigateToWebsite={navigateToWebsite}
      />
    </Suspense>
  );
}
