import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { startAuthentication } from '@simplewebauthn/browser';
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

async function postJson(url, body) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  let data;
  try {
    data = await res.json();
  } catch {
    data = {};
  }

  return { res, data };
}

export const AdminAuthProvider = ({ children }) => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [mfaEnabled, setMfaEnabled] = useState(null);
  const [mfaSetupRequired, setMfaSetupRequired] = useState(false);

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
        setMfaEnabled(Boolean(adminSession.mfaEnabled));
        setMfaSetupRequired(Boolean(adminSession.mfaSetupRequired));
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

  /**
   * Step 1: email + password. The server validates the credentials, checks the
   * admin membership, writes a security event, and either returns a session or
   * asks for the second factor (TOTP / e-mail code).
   */
  const login = useCallback(async (email, password) => {
    try {
      const { res, data } = await postJson('/api/admin/login', { email, password });

      if (res.ok && data.mfaRequired) {
        return {
          ok: false,
          reason: 'mfa_required',
          method: data.method,
          challengeToken: data.challengeToken,
          sentTo: data.sentTo,
          expiresIn: data.expiresIn,
          passkeyAvailable: Boolean(data.passkeyAvailable),
          message:
            data.method === 'passkey'
              ? 'Validez la connexion avec votre passkey (empreinte, visage ou clé de sécurité).'
              : data.method === 'email'
                ? `Un code a été envoyé à ${data.sentTo}.`
                : 'Saisissez le code de votre application d’authentification.',
        };
      }

      if (res.ok && data.session) {
        const { error } = await supabase.auth.setSession(data.session);
        if (error) {
          return {
            ok: false,
            reason: 'session_failed',
            message: 'Connexion impossible. Réessayez.',
          };
        }

        setUser(data.user || null);
        setIsAuthenticated(true);
        setMfaEnabled(Boolean(data.mfaEnabled));
        setMfaSetupRequired(Boolean(data.mfaSetupRequired));
        return {
          ok: true,
          mfaEnabled: Boolean(data.mfaEnabled),
          mfaSetupRequired: Boolean(data.mfaSetupRequired),
        };
      }

      if (data.error === 'ip_blocked' || data.error === 'rate_limited') {
        return {
          ok: false,
          reason: 'blocked',
          message: data.message,
          retryAfter: data.retryAfter,
        };
      }

      if (data.error === 'not_admin') {
        return { ok: false, reason: 'not_admin', message: data.message };
      }

      if (
        data.error === 'email_send_failed' ||
        data.error === 'email_not_configured' ||
        data.error === 'two_factor_misconfigured'
      ) {
        return { ok: false, reason: data.error, message: data.message };
      }

      return {
        ok: false,
        reason: 'invalid_credentials',
        message: data.message || 'Identifiants invalides.',
      };
    } catch {
      return {
        ok: false,
        reason: 'network',
        message: 'Serveur inaccessible. Vérifiez votre connexion.',
      };
    }
  }, []);

  /** Step 2: validate the TOTP code, the e-mail OTP or a backup code. */
  const verifyMfa = useCallback(async (challengeToken, code) => {
    try {
      const { res, data } = await postJson('/api/admin/login/verify', {
        challengeToken,
        code,
      });

      if (res.ok && data.session) {
        const { error } = await supabase.auth.setSession(data.session);
        if (error) {
          return {
            ok: false,
            reason: 'session_failed',
            message: 'Connexion impossible. Réessayez.',
          };
        }

        setUser(data.user || null);
        setIsAuthenticated(true);
        setMfaEnabled(true);
        setMfaSetupRequired(false);
        return { ok: true };
      }

      return {
        ok: false,
        reason: data.error || 'invalid_code',
        message: data.message || 'Code invalide.',
        attemptsLeft: data.attemptsLeft,
      };
    } catch {
      return {
        ok: false,
        reason: 'network',
        message: 'Serveur inaccessible. Vérifiez votre connexion.',
      };
    }
  }, []);

  /** Step 2 (alternative): validate the login with a WebAuthn passkey. */
  const verifyPasskey = useCallback(async (challengeToken) => {
    try {
      const begin = await postJson('/api/admin/login/passkey', {
        action: 'begin',
        challengeToken,
      });
      if (!begin.res.ok) {
        return {
          ok: false,
          reason: begin.data.error || 'passkey_failed',
          message: begin.data.message || 'Passkey indisponible.',
        };
      }

      let assertion;
      try {
        assertion = await startAuthentication({ optionsJSON: begin.data.options });
      } catch (error) {
        return {
          ok: false,
          reason: 'passkey_cancelled',
          message:
            error?.name === 'NotAllowedError'
              ? 'Passkey annulée ou délai dépassé. Réessayez.'
              : 'Impossible d’utiliser cette passkey sur cet appareil.',
        };
      }

      const finish = await postJson('/api/admin/login/passkey', {
        action: 'finish',
        challengeToken,
        response: assertion,
      });

      if (finish.res.ok && finish.data.session) {
        const { error } = await supabase.auth.setSession(finish.data.session);
        if (error) {
          return {
            ok: false,
            reason: 'session_failed',
            message: 'Connexion impossible. Réessayez.',
          };
        }

        setUser(finish.data.user || null);
        setIsAuthenticated(true);
        setMfaEnabled(true);
        setMfaSetupRequired(false);
        return { ok: true };
      }

      return {
        ok: false,
        reason: finish.data.error || 'passkey_failed',
        message: finish.data.message || 'Passkey refusée.',
        attemptsLeft: finish.data.attemptsLeft,
      };
    } catch {
      return {
        ok: false,
        reason: 'network',
        message: 'Serveur inaccessible. Vérifiez votre connexion.',
      };
    }
  }, []);

  /** Re-send the e-mail code without restarting the password step. */
  const resendMfa = useCallback(async (challengeToken) => {
    try {
      const { res, data } = await postJson('/api/admin/login/resend', {
        challengeToken,
      });

      if (res.ok) {
        return { ok: true, sentTo: data.sentTo, expiresIn: data.expiresIn };
      }

      return {
        ok: false,
        reason: data.error || 'resend_failed',
        message: data.message || 'Impossible de renvoyer le code.',
        retryAfter: data.retryAfter,
      };
    } catch {
      return { ok: false, reason: 'network', message: 'Serveur inaccessible.' };
    }
  }, []);

  /** Re-read the session so the UI knows when 2FA is enabled/disabled. */
  const refreshSecurityState = useCallback(async () => {
    const adminSession = await checkIsAdmin();
    if (!adminSession) return null;

    setMfaEnabled(Boolean(adminSession.mfaEnabled));
    setMfaSetupRequired(Boolean(adminSession.mfaSetupRequired));
    return adminSession;
  }, []);

  const logout = useCallback(async () => {
    try {
      await adminFetch('/api/admin/session', { method: 'DELETE' });
    } catch {
      // best effort: the local session is cleared even if the API is unreachable
    }
    await supabase.auth.signOut();
    setIsAuthenticated(false);
    setUser(null);
    setMfaEnabled(null);
    setMfaSetupRequired(false);
  }, []);

  return (
    <AdminAuthContext.Provider
      value={{
        isAuthenticated,
        login,
        verifyMfa,
        verifyPasskey,
        resendMfa,
        logout,
        loading,
        user,
        email: user?.email || null,
        mfaEnabled,
        mfaSetupRequired,
        refreshSecurityState,
      }}
    >
      {children}
    </AdminAuthContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useAdminAuth = () => useContext(AdminAuthContext);
