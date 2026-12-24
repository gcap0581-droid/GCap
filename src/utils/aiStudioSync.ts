// AI Studio & GitHub Live Auto-Sync Engine
// Ensures: "Kuch bhi update ya change karne per admin ya GitHub me kuch bhi new ho wo sub kuch
// kisi dusre ke mobile me jo pahle se app install ho open hote hi sara change leker hi khule"
//
// Detects any updates deployed from GitHub or Google AI Studio and automatically updates the app
// on any user's installed mobile PWA or browser immediately upon launch without requiring reinstallation.

import { subscribeToRealtimeEvents } from './realtimeSync';
import { apiFetch } from './apiConfig';

export interface BuildVersionInfo {
  buildId: string;
  buildTime: string;
  appVersion: string;
  source: string;
  message?: string;
  autoReloadEnabled?: boolean;
  lastDbUpdate?: string;
  serverTime?: number;
}

// Injected during build by Vite `define`, or fallback to build timestamp
declare const __APP_BUILD_ID__: string | undefined;
declare const __APP_BUILD_TIME__: string | undefined;

export const CURRENT_BUILD_ID: string =
  typeof __APP_BUILD_ID__ !== 'undefined' && __APP_BUILD_ID__
    ? __APP_BUILD_ID__
    : '1773424900000';

export const CURRENT_BUILD_TIME: string =
  typeof __APP_BUILD_TIME__ !== 'undefined' && __APP_BUILD_TIME__
    ? __APP_BUILD_TIME__
    : new Date().toISOString();

export const APP_VERSION = '2.7.7';

type UpdateCallback = (info: BuildVersionInfo) => void;
const updateListeners: Set<UpdateCallback> = new Set();

let isChecking = false;
let lastVersionCheckAt = 0;
let updateAvailable: BuildVersionInfo | null = null;
let isUpdatingNow = false;

export function subscribeToAiStudioUpdates(callback: UpdateCallback): () => void {
  updateListeners.add(callback);
  if (updateAvailable) {
    callback(updateAvailable);
  }
  return () => {
    updateListeners.delete(callback);
  };
}

export function isIframeContext(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

/**
 * Flushes all outdated service worker caches and performs a clean reload
 * preserving all user localStorage (wallet, session, tokens, settings).
 */
export async function applyAiStudioUpdateNow(targetBuildId?: string): Promise<void> {
  if (isUpdatingNow) return;

  // Loop guard: prevent multiple reloads within 5 seconds
  const lastReloadTime = Number(sessionStorage.getItem('gcap_last_reload_timestamp') || '0');
  const now = Date.now();
  if (now - lastReloadTime < 5000) {
    return;
  }

  isUpdatingNow = true;
  sessionStorage.setItem('gcap_last_reload_timestamp', String(now));

  try {
    const buildIdToRecord = targetBuildId || updateAvailable?.buildId || Date.now().toString();

    // Save build acknowledgment in localStorage & sessionStorage
    localStorage.setItem('gcap_installed_build_id', buildIdToRecord);
    sessionStorage.setItem('gcap_last_auto_reload_build', buildIdToRecord);
    sessionStorage.setItem('gcap_session_build_id', buildIdToRecord);

    // 1. Clear all CacheStorage to evict stale Vite bundles
    if ('caches' in window) {
      try {
        const cacheKeys = await caches.keys();
        await Promise.all(cacheKeys.map((key) => caches.delete(key)));
      } catch (e) {
        console.log('[AutoSync] Cache clearing error:', e);
      }
    }

    // 2. Unregister / update service workers so new script hashes take effect
    if ('serviceWorker' in navigator) {
      try {
        const registrations = await navigator.serviceWorker.getRegistrations();
        for (const reg of registrations) {
          await reg.update();
        }
      } catch (_) {}
    }

    // 3. Smooth reload once
    window.location.reload();
  } catch {
    isUpdatingNow = false;
  }
}

/**
 * Checks the server /version.json to see if a new build from GitHub or AI Studio exists.
 * If autoApply=true and a new build is detected, it auto-applies immediately.
 */
export async function checkForAiStudioUpdate(autoApplyOnDetect: boolean = true): Promise<{
  hasUpdate: boolean;
  remoteInfo?: BuildVersionInfo;
  error?: string;
}> {
  if (isChecking || isUpdatingNow) return { hasUpdate: false };
  const nowCheck = Date.now();
  if (nowCheck - lastVersionCheckAt < 60000) return { hasUpdate: false };
  lastVersionCheckAt = nowCheck;
  isChecking = true;

  try {
    const response = await apiFetch(`/version.json?_nocache=${Date.now()}`, {
      headers: {
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        Pragma: 'no-cache',
      },
    });

    if (!response.ok) {
      isChecking = false;
      return { hasUpdate: false, error: `HTTP ${response.status}` };
    }

    const remoteInfo: BuildVersionInfo = await response.json();
    isChecking = false;

    // Save build ID on first boot to prevent reloading loop
    const activeSessionBuild = sessionStorage.getItem('gcap_session_build_id');
    if (!activeSessionBuild) {
      sessionStorage.setItem('gcap_session_build_id', remoteInfo.buildId || 'v1');
      return { hasUpdate: false, remoteInfo };
    }

    // Compare server build ID against active session build ID
    const isDifferent = remoteInfo.buildId && remoteInfo.buildId !== activeSessionBuild;

    if (isDifferent) {
      updateAvailable = remoteInfo;
      updateListeners.forEach((fn) => fn(remoteInfo));

      if (autoApplyOnDetect && sessionStorage.getItem('gcap_last_auto_reload_build') !== remoteInfo.buildId) {
        sessionStorage.setItem('gcap_last_auto_reload_build', remoteInfo.buildId);
        sessionStorage.setItem('gcap_session_build_id', remoteInfo.buildId);
        await applyAiStudioUpdateNow(remoteInfo.buildId);
      }

      return { hasUpdate: true, remoteInfo };
    }

    updateAvailable = null;
    return { hasUpdate: false, remoteInfo };
  } catch (err: unknown) {
    isChecking = false;
    const msg = err instanceof Error ? err.message : String(err);
    return { hasUpdate: false, error: msg };
  }
}

export async function checkAndAutoApplyOnLaunch(): Promise<void> {
  try {
    if (typeof window === 'undefined') return;
    await checkForAiStudioUpdate(true);
  } catch (e) {
    console.log('[AutoSync] Launch check error:', e);
  }
}

/**
 * Initializes continuous background polling and real-time triggers for AI Studio updates
 */
export function initAiStudioLiveSync(): () => void {
  // 1. Check immediately on app boot
  checkAndAutoApplyOnLaunch();

  // 2. Background version check every 5 minutes (SSE SYSTEM_FORCE_UPDATE pushes instant updates)
  const interval = setInterval(() => {
    if (typeof document === 'undefined' || document.visibilityState !== 'hidden') {
      checkForAiStudioUpdate(true);
    }
  }, 300000);

  // 3. Whenever user resumes the app on mobile (cooldown prevents request bursts)
  const onVisibilityChange = () => {
    if (document.visibilityState === 'visible') {
      checkForAiStudioUpdate(true);
    }
  };
  document.addEventListener('visibilitychange', onVisibilityChange);

  // 4. Window focus check (throttled by 60s cooldown)
  const onFocus = () => {
    checkForAiStudioUpdate(true);
  };
  window.addEventListener('focus', onFocus);

  // 5. SSE Real-Time Sync: Only check build on explicit SYSTEM_FORCE_UPDATE (not every STATE_CHANGED)
  const unsubscribeSse = subscribeToRealtimeEvents((event) => {
    if (event.type === 'SYSTEM_FORCE_UPDATE') {
      lastVersionCheckAt = 0;
      checkForAiStudioUpdate(true);
    }
  });

  // 6. Broadcast channel for multi-tab sync or admin force-refresh
  let bc: BroadcastChannel | null = null;
  if ('BroadcastChannel' in window) {
    try {
      bc = new BroadcastChannel('aistudio_live_sync');
      bc.onmessage = (event) => {
        if (event.data?.type === 'FORCE_REFRESH_BROADCAST') {
          applyAiStudioUpdateNow(event.data?.buildId);
        } else if (event.data?.type === 'CHECK_BUILD') {
          checkForAiStudioUpdate(true);
        }
      };
    } catch {
      // ignore BroadcastChannel errors in restricted contexts
    }
  }

  return () => {
    clearInterval(interval);
    document.removeEventListener('visibilitychange', onVisibilityChange);
    window.removeEventListener('focus', onFocus);
    unsubscribeSse();
    if (bc) {
      bc.close();
    }
  };
}

/**
 * Broadcasts a force-refresh command to all clients, tabs, and calls server endpoint
 */
export async function broadcastAiStudioForceUpdate(): Promise<void> {
  const newTimestamp = Date.now().toString();

  // 1. Post to BroadcastChannel
  if ('BroadcastChannel' in window) {
    try {
      const bc = new BroadcastChannel('aistudio_live_sync');
      bc.postMessage({ type: 'FORCE_REFRESH_BROADCAST', buildId: newTimestamp, timestamp: Date.now() });
      bc.close();
    } catch {
      // ignore
    }
  }

  // 2. Trigger local storage event for cross-tab notification
  localStorage.setItem('gcap_force_update_trigger', newTimestamp);

  // 3. Notify backend server to broadcast via SSE worldwide to all installed devices
  try {
    await fetch('/api/admin/force-refresh', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err) {
    console.log('[AutoSync] Server force-refresh broadcast error:', err);
  }
}
