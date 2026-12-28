'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  onAuthChanged,
  signInWithGoogle,
  signInWithFacebook,
  signInWithLeagueCredentials,
  checkGoogleRedirectResult,
  autoLinkFacebookToProfile,
  logoutUser,
  engineAuth,
  checkUnifiedCommissionerAccess,
  syncUserRecord,
  saveOperatorSession,
  UserSessionProfile,
} from '@/services/firebase';
import { Scene, ScoreboardState, StreamSettings } from '@/types/broadcast';
import { BrandKit } from '@/types/streamlabs';
import { scoreboardSync, resolveScoreboardSessionUser, isSyntheticBrandEmail } from '@/services/scoreboardSync';

function syncNonSyntheticSessionUser(email?: string | null): void {
  let existing = '';
  try {
    existing = localStorage.getItem('hc_session_user') || '';
  } catch {}
  const resolved = resolveScoreboardSessionUser(email, existing);
  try {
    localStorage.setItem('hc_session_user', resolved);
  } catch {}
  scoreboardSync.setSessionUser(resolved);
}

export interface CommissionerAccessState {
  checked: boolean;
  approved: boolean;
  isSuperAdmin: boolean;
  status: string;
}

const INITIAL_ACCESS: CommissionerAccessState = { checked: false, approved: false, isSuperAdmin: false, status: 'unchecked' };

/** Real login email wins unless the operator explicitly chose a manual override pairing. */
function pairingFor(prof: UserSessionProfile | null | undefined, email?: string | null): string {
  const ss = prof?.streamSettings;
  return ss?.scoreboardManualOverride && ss.scoreboardSessionUser ? ss.scoreboardSessionUser : email || '';
}

interface AuthContextType {
  user: User | null;
  profile: UserSessionProfile | null;
  loading: boolean;
  authError: string | null;
  signInGoogle: () => Promise<User | null>;
  signInFacebook: () => Promise<User | null>;
  signInWithCredentials: (email: string, password: string) => Promise<User | null>;
  clearAuthError: () => void;
  signOut: () => Promise<void>;
  updateAssignedCourt: (courtName: string) => Promise<void>;
  saveSessionState: (data: {
    scenes?: Scene[];
    scoreboard?: Partial<ScoreboardState>;
    settings?: Partial<StreamSettings>;
    brandKit?: Partial<BrandKit>;
    connectedAccounts?: Partial<NonNullable<UserSessionProfile['connectedAccounts']>>;
  }) => Promise<void>;
  refreshProfile: () => Promise<void>;
  commissionerAccess: CommissionerAccessState;
  recheckAccess: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  profile: null,
  loading: true,
  authError: null,
  signInGoogle: async () => null,
  signInFacebook: async () => null,
  signInWithCredentials: async () => null,
  clearAuthError: () => {},
  signOut: async () => {},
  updateAssignedCourt: async () => {},
  saveSessionState: async () => {},
  refreshProfile: async () => {},
  commissionerAccess: INITIAL_ACCESS,
  recheckAccess: async () => {},
});

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserSessionProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [commissionerAccess, setCommissionerAccess] = useState<CommissionerAccessState>(INITIAL_ACCESS);

  const runAccessCheck = async (u: User | null, prof?: UserSessionProfile | null) => {
    if (!u) {
      setCommissionerAccess(INITIAL_ACCESS);
      return;
    }
    let checkEmail: string | null | undefined = u.email;
    if (isSyntheticBrandEmail(checkEmail)) {
      let saved = '';
      try {
        saved = localStorage.getItem('hc_session_user') || '';
      } catch {}
      checkEmail = resolveScoreboardSessionUser(prof?.streamSettings?.scoreboardSessionUser, saved) || checkEmail;
    }
    try {
      const res = await checkUnifiedCommissionerAccess(checkEmail);
      setCommissionerAccess({ checked: true, approved: res.approved, isSuperAdmin: res.isSuperAdmin, status: res.status });
    } catch {
      setCommissionerAccess({ checked: true, approved: false, isSuperAdmin: false, status: 'error' });
    }
  };

  const recheckAccess = async () => {
    await runAccessCheck(user, profile);
  };

  useEffect(() => {
    // 1. Check if returning from a Google OAuth redirect or Facebook OAuth callback
    checkGoogleRedirectResult().then((redirectUser) => {
      if (redirectUser) {
        setUser(redirectUser);
        syncUserRecord(redirectUser).then((prof) => {
          setProfile(prof);
          syncNonSyntheticSessionUser(pairingFor(prof, redirectUser.email));
          void runAccessCheck(redirectUser, prof);
        });
      }
    });

    // Check if Facebook OAuth just completed in same-window redirect mode (or via cookie)
    try {
      let fbPayloadRaw = localStorage.getItem('fb_auth_callback_payload');
      if (!fbPayloadRaw && typeof document !== 'undefined') {
        const match = document.cookie.match(/(?:^|;\s*)ezlive_fb_session=([^;]*)/);
        if (match && match[1]) {
          fbPayloadRaw = decodeURIComponent(match[1]);
          // Clear the one-time transfer cookie after reading
          document.cookie = 'ezlive_fb_session=; path=/; max-age=0';
        }
      }
      if (fbPayloadRaw) {
        localStorage.removeItem('fb_auth_callback_payload');
        const parsed = JSON.parse(fbPayloadRaw);
        if (parsed?.token && parsed?.user) {
          localStorage.setItem('fb_user_access_token', parsed.token);
          if (parsed.user.name) localStorage.setItem('fb_user_name', parsed.user.name);
          if (parsed.user.picture) localStorage.setItem('fb_user_picture', parsed.user.picture);
          const email = (parsed.user.email || '').trim().toLowerCase();
          const safeUid = email
            ? 'fb_' + email.replace(/[\.\#\$\[\]@]/g, '_')
            : `fb_${parsed.user.id || Date.now()}`;
          const fbAuthUser: unknown = {
            uid: safeUid,
            email: email || `${parsed.user.id || 'user'}@facebook.com`,
            displayName: parsed.user.name || 'Facebook Operator',
            photoURL: parsed.user.picture || '',
            emailVerified: true,
          };
          localStorage.setItem('ezlive_custom_auth_user', JSON.stringify(fbAuthUser));
          autoLinkFacebookToProfile(safeUid, email, parsed.token, parsed.user).then(() => {
            syncUserRecord(fbAuthUser as User).then((prof) => {
              setUser(fbAuthUser as User);
              setProfile(prof);
              syncNonSyntheticSessionUser(pairingFor(prof, (fbAuthUser as User).email));
              void runAccessCheck(fbAuthUser as User, prof);
            });
          });
        }
      }
    } catch {}

    // 2. Check existing session in localStorage
    try {
      const savedUser = localStorage.getItem('hc_session_user');
      if (savedUser) {
        syncNonSyntheticSessionUser(savedUser);
      }
    } catch {}

    // 3. Listen to Firebase Auth state (with fallback to saved custom League/Facebook session)
    const unsubscribe = onAuthChanged(async (firebaseUser) => {
      if (firebaseUser) {
        setUser(firebaseUser);
        try {
          // Always sync against Firebase RTDB Cloud Profile so new devices pull Facebook/YouTube/keys!
          const synced = await syncUserRecord(firebaseUser);
          setProfile(synced);
          syncNonSyntheticSessionUser(pairingFor(synced, firebaseUser.email));
        void runAccessCheck(firebaseUser, synced);
        } catch (err) {
          console.warn('Error syncing operator session:', err);
        }
      } else {
        // Check if logged in via League Credentials or Facebook Graph OAuth
        let customUser: User | null = null;
        try {
          const rawCustom = localStorage.getItem('ezlive_custom_auth_user');
          if (rawCustom) {
            customUser = JSON.parse(rawCustom) as User;
          }
        } catch {}

        if (customUser) {
          setUser(customUser);
          try {
            const synced = await syncUserRecord(customUser);
            setProfile(synced);
            syncNonSyntheticSessionUser(pairingFor(synced, customUser.email));
        void runAccessCheck(customUser, synced);
          } catch {}
        } else {
          await engineAuth.authStateReady().catch(() => {});
          const engineUser = engineAuth.currentUser;
          if (engineUser) {
            setUser(engineUser);
            try {
              const synced = await syncUserRecord(engineUser);
              setProfile(synced);
              syncNonSyntheticSessionUser(pairingFor(synced, engineUser.email));
              void runAccessCheck(engineUser, synced);
            } catch {}
          } else {
            setUser(null);
            setProfile(null);
            setCommissionerAccess(INITIAL_ACCESS);
          }
        }
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const refreshProfile = async () => {
    if (!user) return;
    const synced = await syncUserRecord(user);
    setProfile(synced);
  };

  const signInGoogle = async (): Promise<User | null> => {
    setLoading(true);
    setAuthError(null);
    try {
      const u = await signInWithGoogle();
      if (u) {
        setUser(u);
        const prof = await syncUserRecord(u);
        setProfile(prof);
        syncNonSyntheticSessionUser(pairingFor(prof, u.email));
        void runAccessCheck(u, prof);
        return u;
      }
      return null;
    } catch (err: unknown) {
      console.error('Google Sign-In failed:', err);
      const errCode = (err as { code?: string })?.code || '';
      const errMsg = (err as { message?: string })?.message || '';
      if (errCode === 'auth/unauthorized-domain') {
        setAuthError(
          `Google OAuth domain authorization needed for "${window.location.hostname}". You can sign in instantly with Facebook or League Credentials below.`
        );
      } else if (errCode === 'auth/popup-closed-by-user') {
        setAuthError('Google sign-in window was closed.');
      } else if (errCode === 'auth/popup-blocked') {
        setAuthError('Popup blocked by browser. Redirecting to Google Sign-In...');
      } else {
        setAuthError(errMsg || 'Failed to authenticate with Google.');
      }
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const signInFacebook = async (): Promise<User | null> => {
    setLoading(true);
    setAuthError(null);
    try {
      const u = await signInWithFacebook();
      if (u) {
        setUser(u);
        const prof = await syncUserRecord(u);
        setProfile(prof);
        syncNonSyntheticSessionUser(pairingFor(prof, u.email));
        void runAccessCheck(u, prof);
        return u;
      }
      return null;
    } catch (err: unknown) {
      console.error('Facebook Sign-In failed:', err);
      const errMsg = (err as { message?: string })?.message || '';
      setAuthError(errMsg || 'Failed to authenticate with Facebook.');
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const signInWithCredentials = async (email: string, password: string): Promise<User | null> => {
    setLoading(true);
    setAuthError(null);
    try {
      const u = await signInWithLeagueCredentials(email, password);
      if (u) {
        setUser(u);
        const prof = await syncUserRecord(u);
        setProfile(prof);
        syncNonSyntheticSessionUser(pairingFor(prof, u.email));
        void runAccessCheck(u, prof);
        return u;
      }
      return null;
    } catch (err: unknown) {
      console.error('League login failed:', err);
      setAuthError('Invalid League credentials. Please verify your email and password.');
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const clearAuthError = () => setAuthError(null);

  const signOut = async () => {
    try {
      localStorage.removeItem('hc_session_user');
      localStorage.removeItem('ezlive_custom_auth_user');
      const rawSettings = localStorage.getItem('ezlive_settings_v1');
      if (rawSettings) {
        const parsedSettings = JSON.parse(rawSettings);
        parsedSettings.scoreboardSessionUser = '';
        parsedSettings.scoreboardManualOverride = false;
        localStorage.setItem('ezlive_settings_v1', JSON.stringify(parsedSettings));
      }
    } catch {}
    scoreboardSync.setSessionUser('');
    await logoutUser();
    setCommissionerAccess(INITIAL_ACCESS);
    setUser(null);
    setProfile(null);
    setAuthError(null);
  };

  const updateAssignedCourt = async (courtName: string) => {
    if (!user) return;
    setProfile((prev) => (prev ? { ...prev, assignedCourt: courtName } : null));
    const updated = await saveOperatorSession(user.uid, { email: user.email || undefined, assignedCourt: courtName });
    if (updated) setProfile(updated);
  };

  const saveSessionState = async (data: {
    scenes?: Scene[];
    scoreboard?: Partial<ScoreboardState>;
    settings?: Partial<StreamSettings>;
    brandKit?: Partial<BrandKit>;
    connectedAccounts?: Partial<NonNullable<UserSessionProfile['connectedAccounts']>>;
  }) => {
    const uid = user?.uid || 'default_operator';
    const email = user?.email || (typeof window !== 'undefined' ? localStorage.getItem('hc_session_user') || '' : '');
    const updated = await saveOperatorSession(uid, { ...data, email: email || undefined });
    if (updated) {
      setProfile(updated);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        loading,
        authError,
        signInGoogle,
        signInFacebook,
        signInWithCredentials,
        clearAuthError,
        signOut,
        updateAssignedCourt,
        saveSessionState,
        refreshProfile,
        commissionerAccess,
        recheckAccess,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
