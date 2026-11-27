import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabaseClient';
import { adminFetch } from '../lib/api';

const AdminAuthContext = createContext();

async function checkIsAdmin() {
  try {
    const res = await adminFetch('/api/admin/session');
    if (!res.ok) return null;
    const data = await res.json();
    return data.admin ? data : null;
  } catch {
    return null;
  }
}

export const AdminAuthProvider = ({ children }) => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    const bootstrap = async () => {
      const { data } = await supabase.auth.getSession();
      if (!active) return;

      if (!data.session) {
        setLoading(false);
        return;
      }

      setUser(data.session.user);
      const adminSession = await checkIsAdmin();
      if (!active) return;

      if (adminSession) {
        setIsAuthenticated(true);
      } else {
        await supabase.auth.signOut();
        setIsAuthenticated(false);
      }

      setLoading(false);
    };

    bootstrap();

    const { data: subscription } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user || null);
      if (!session) setIsAuthenticated(false);
    });

    return () => {
      active = false;
      subscription?.subscription?.unsubscribe?.();
    };
  }, []);

  const login = useCallback(async (email, password) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      return { ok: false, reason: 'invalid_credentials', message: error.message };
    }

    const adminSession = await checkIsAdmin();
    if (!adminSession) {
      await supabase.auth.signOut();
      return { ok: false, reason: 'not_admin' };
    }

    setIsAuthenticated(true);
    return { ok: true };
  }, []);

  const logout = useCallback(async () => {
    await supabase.auth.signOut();
    setIsAuthenticated(false);
    setUser(null);
  }, []);

  return (
    <AdminAuthContext.Provider
      value={{ isAuthenticated, login, logout, loading, user, email: user?.email || null }}
    >
      {children}
    </AdminAuthContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useAdminAuth = () => useContext(AdminAuthContext);
