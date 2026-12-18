import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { setAuthToken, syncProfile, fetchProfile, updateProfile as updateProfileRequest } from '../api/api.js';
import { supabase } from '../config/supabase.js';

const AuthContext = createContext(null);

const buildUserFromSupabaseSession = (authUser) => {
  if (!authUser) return null;
  const name = authUser.user_metadata?.full_name || authUser.email?.split('@')[0] || 'User';
  return {
    id: authUser.id,
    name,
    email: authUser.email || '',
    role: 'user',
    profile: { fullName: name },
    reports: [],
    appointments: [],
    notifications: [],
    history: []
  };
};

export const AuthProvider = ({ children }) => {
  const [token, setToken] = useState(() => localStorage.getItem('vitalis_token') || '');
  const [user, setUser] = useState(() => {
    try {
      const stored = localStorage.getItem('vitalis_user');
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(false);
  const [initialized, setInitialized] = useState(() => {
    return !!(localStorage.getItem('vitalis_token') && localStorage.getItem('vitalis_user'));
  });
  const [error, setError] = useState('');
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [isRegisterModalOpen, setIsRegisterModalOpen] = useState(false);
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);
  const [showSplash, setShowSplash] = useState(false);
  const splashTimerRef = useRef(null);

  const triggerSplash = () => {
    if (splashTimerRef.current) {
      clearTimeout(splashTimerRef.current);
    }
    setShowSplash(true);
    splashTimerRef.current = setTimeout(() => {
      setShowSplash(false);
      splashTimerRef.current = null;
    }, 3800);
  };

  useEffect(() => {
    return () => {
      if (splashTimerRef.current) {
        clearTimeout(splashTimerRef.current);
      }
    };
  }, []);

  const clearAuthState = () => {
    setUser(null);
    setToken('');
    setAuthToken(null);
    localStorage.removeItem('vitalis_user');
    localStorage.removeItem('vitalis_token');
  };

  const establishSession = async (session) => {
    const activeToken = session?.access_token;
    if (!activeToken) {
      clearAuthState();
      return null;
    }

    setToken(activeToken);
    setAuthToken(activeToken);
    localStorage.setItem('vitalis_token', activeToken);

    try {
      await syncProfile();
      const response = await fetchProfile();
      if (response?.data?.user) {
        setUser(response.data.user);
        localStorage.setItem('vitalis_user', JSON.stringify(response.data.user));
        return response.data.user;
      }
    } catch (err) {
      console.error('Error syncing/fetching profile:', err);
      if (err?.response?.status === 401) {
        clearAuthState();
        return null;
      }
      const fallbackUser = buildUserFromSupabaseSession(session.user);
      if (fallbackUser) {
        setUser(fallbackUser);
        localStorage.setItem('vitalis_user', JSON.stringify(fallbackUser));
        return fallbackUser;
      }
    }
    return null;
  };

  useEffect(() => {
    const initialToken = localStorage.getItem('vitalis_token');
    if (initialToken) {
      setAuthToken(initialToken);
    }

    if (!supabase) {
      setInitialized(true);
      return undefined;
    }

    supabase.auth.getSession().then((res) => {
      handleSession(res?.data?.session || null);
    }).catch((err) => {
      console.warn('Supabase getSession note:', err);
      setInitialized(true);
    });

    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      handleSession(session);
    });

    return () => data?.subscription?.unsubscribe?.();
  }, []);

  const handleSession = async (session) => {
    if (session?.access_token) {
      await establishSession(session);
    } else {
      clearAuthState();
    }
    setInitialized(true);
  };

  const register = async (payload) => {
    if (!supabase) {
      const err = new Error('Authentication service is not configured.');
      setError(err.message);
      throw err;
    }

    setLoading(true);
    setError('');
    try {
      const normalizedEmail = (payload.email || '').toLowerCase().trim();
      const password = payload.password || '';
      const name = (payload.name || '').trim() || normalizedEmail.split('@')[0];

      if (!normalizedEmail || !password) {
        throw new Error('Email and password are required.');
      }

      const { data, error: signUpError } = await supabase.auth.signUp({
        email: normalizedEmail,
        password,
        options: { data: { full_name: name } }
      });

      if (signUpError) {
        throw signUpError;
      }

      if (data?.session) {
        await establishSession(data.session);
        setInitialized(true);
        triggerSplash();
      }

      return data;
    } catch (err) {
      setError(err?.message || 'Unable to create your account.');
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const login = async (payload) => {
    if (!supabase) {
      const err = new Error('Authentication service is not configured.');
      setError(err.message);
      throw err;
    }

    setLoading(true);
    setError('');
    try {
      const normalizedEmail = (payload.email || '').toLowerCase().trim();
      const password = payload.password || '';

      if (!normalizedEmail || !password) {
        throw new Error('Email and password are required.');
      }

      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email: normalizedEmail,
        password
      });

      if (signInError) {
        throw signInError;
      }

      if (!data?.session) {
        throw new Error('No active session returned. Please verify your email or try again.');
      }

      await establishSession(data.session);
      setInitialized(true);
      triggerSplash();
      return data;
    } catch (err) {
      setError(err?.message || 'Invalid email or password.');
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const loginWithGoogle = async () => {
    if (!supabase) {
      const err = new Error('Authentication service is not configured.');
      setError(err.message);
      throw err;
    }
    setError('');
    try {
      const { error: signInError } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: window.location.origin + '/app'
        }
      });
      if (signInError) throw signInError;
    } catch (err) {
      setError(err.message || 'Unable to sign in with Google.');
      throw err;
    }
  };

  const logout = async () => {
    try {
      if (supabase) {
        await supabase.auth.signOut();
      }
    } catch (err) {
      console.error('Error logging out:', err);
    }
    clearAuthState();
    setError('');
  };

  const updateProfile = async (payload) => {
    setLoading(true);
    try {
      const response = await updateProfileRequest(payload);
      if (response?.data?.user) {
        setUser(response.data.user);
        localStorage.setItem('vitalis_user', JSON.stringify(response.data.user));
      }
      setError('');
      return response;
    } catch (err) {
      setError(err?.response?.data?.message || 'Unable to update profile.');
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const changePassword = async (payload) => {
    if (!supabase) {
      const err = new Error('Authentication service is not configured.');
      setError(err.message);
      throw err;
    }

    setLoading(true);
    try {
      if (payload?.currentPassword && user?.email && (user?.authProvider === 'email' || !user?.authProvider)) {
        const { error: verifyError } = await supabase.auth.signInWithPassword({
          email: user.email,
          password: payload.currentPassword
        });
        if (verifyError) {
          throw new Error('Current password is incorrect.');
        }
      }

      const { error: updateError } = await supabase.auth.updateUser({
        password: payload.newPassword
      });
      if (updateError) throw updateError;

      setError('');
      return true;
    } catch (err) {
      setError(err.message || 'Unable to change password.');
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const value = useMemo(
    () => ({
      user,
      token,
      loading,
      initialized,
      error,
      register,
      login,
      loginWithGoogle,
      logout,
      updateProfile,
      changePassword,
      setError,
      isLoginModalOpen,
      openLoginModal: () => setIsLoginModalOpen(true),
      closeLoginModal: () => setIsLoginModalOpen(false),
      isRegisterModalOpen,
      openRegisterModal: () => setIsRegisterModalOpen(true),
      closeRegisterModal: () => setIsRegisterModalOpen(false),
      isLogoutModalOpen,
      openLogoutModal: () => setIsLogoutModalOpen(true),
      closeLogoutModal: () => setIsLogoutModalOpen(false),
      showSplash,
      triggerSplash
    }),
    [user, token, loading, initialized, error, isLoginModalOpen, isRegisterModalOpen, isLogoutModalOpen, showSplash]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
