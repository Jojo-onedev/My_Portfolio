import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAdminAuth } from '../../../context/AdminAuthContext';
import { motion } from 'framer-motion';

const AdminLogin = () => {
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    username: '', // Honeypot field (hidden from users)
  });
  const [step, setStep] = useState('credentials');
  const [challenge, setChallenge] = useState(null);
  const [code, setCode] = useState('');
  const [info, setInfo] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [error, setError] = useState('');

  const { login, verifyMfa, verifyPasskey, resendMfa } = useAdminAuth();
  const navigate = useNavigate();

  const handleChange = (event) => {
    const { name, value } = event.target;
    setFormData((previous) => ({ ...previous, [name]: value }));
  };

  const resetToCredentials = () => {
    setStep('credentials');
    setChallenge(null);
    setCode('');
    setInfo('');
    setError('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setInfo('');

    // Bot detection: a real user never fills this hidden field.
    if (formData.username) {
      return;
    }

    setIsLoading(true);

    const result = await login(formData.email, formData.password);

    if (result.ok) {
      navigate(result.mfaSetupRequired ? '/admin/security' : '/admin/dashboard');
      return;
    }

    if (result.reason === 'mfa_required') {
      setChallenge({
        token: result.challengeToken,
        method: result.method,
        sentTo: result.sentTo,
        passkeyAvailable: Boolean(result.passkeyAvailable),
      });
      setStep('mfa');
      setInfo(result.message || '');
      setCode('');
      setIsLoading(false);
      return;
    }

    setError(result.message || 'Identifiants invalides.');
    setIsLoading(false);
  };

  const handleVerify = async (event) => {
    event.preventDefault();
    setError('');

    if (!challenge?.token) {
      resetToCredentials();
      return;
    }

    if (!code.trim()) {
      setError('Saisissez le code reçu.');
      return;
    }

    setIsLoading(true);
    const result = await verifyMfa(challenge.token, code.trim());

    if (result.ok) {
      navigate('/admin/dashboard');
      return;
    }

    if (result.reason === 'passkey_required') {
      setChallenge((previous) => ({ ...previous, method: 'passkey' }));
      setError(result.message || 'Utilisez votre passkey pour valider cette connexion.');
      setIsLoading(false);
      return;
    }

    if (
      result.reason === 'challenge_expired' ||
      result.reason === 'invalid_challenge' ||
      result.reason === 'too_many_attempts'
    ) {
      setError(result.message || 'Session expirée. Reconnectez-vous.');
      setIsLoading(false);
      setStep('credentials');
      setChallenge(null);
      setCode('');
      return;
    }

    setError(result.message || 'Code invalide.');
    setIsLoading(false);
  };

  const handlePasskey = async () => {
    setError('');

    if (!challenge?.token) {
      resetToCredentials();
      return;
    }

    setIsLoading(true);
    const result = await verifyPasskey(challenge.token);

    if (result.ok) {
      navigate('/admin/dashboard');
      return;
    }

    if (
      result.reason === 'challenge_expired' ||
      result.reason === 'invalid_challenge' ||
      result.reason === 'too_many_attempts' ||
      result.reason === 'too_many_passkeys'
    ) {
      setError(result.message || 'Session expirée. Reconnectez-vous.');
      setIsLoading(false);
      setStep('credentials');
      setChallenge(null);
      setCode('');
      return;
    }

    setError(result.message || 'Passkey refusée.');
    setIsLoading(false);
  };

  const handleResend = async () => {
    if (!challenge?.token || isResending) return;

    setIsResending(true);
    setError('');

    const result = await resendMfa(challenge.token);

    if (result.ok) {
      setInfo(`Nouveau code envoyé à ${result.sentTo}.`);
    } else {
      setError(result.message || 'Impossible de renvoyer le code.');
    }

    setIsResending(false);
  };

  return (
    <div className="min-h-screen bg-[var(--pf-ink)] text-[var(--pf-text)] flex items-center justify-center p-6 transition-colors duration-500 [font-family:var(--pf-font-body)]">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md border border-[var(--pf-line)] bg-[var(--pf-panel)] rounded-[28px] p-12"
      >
        <div className="text-center mb-10">
          <h1 className="text-3xl font-black [font-family:var(--pf-font-display)] tracking-tighter text-[var(--pf-text)] mb-2 uppercase">
            Admin Access
          </h1>
          <p className="text-[var(--pf-text-soft)] font-light text-sm uppercase tracking-widest">
            {step === 'mfa' ? 'Validation en deux étapes' : 'Maîtrisez votre présence numérique'}
          </p>
        </div>

        {step === 'credentials' ? (
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Honeypot field - catches automated bots */}
            <div className="hidden" aria-hidden="true">
              <input
                type="text"
                name="username"
                tabIndex="-1"
                autoComplete="off"
                value={formData.username}
                onChange={handleChange}
              />
            </div>

            <div>
              <label
                htmlFor="admin-email"
                className="block text-[10px] font-bold [font-family:var(--pf-font-body)] uppercase tracking-[0.2em] mb-3 ml-1 text-[var(--pf-red)]"
              >
                Email
              </label>
              <input
                id="admin-email"
                type="email"
                name="email"
                autoComplete="username"
                value={formData.email}
                onChange={handleChange}
                className="w-full px-6 py-4 rounded-lg bg-[var(--pf-ink)] border border-[var(--pf-line)] text-[var(--pf-text)] focus:border-[var(--pf-red)] outline-none transition-all placeholder-[var(--pf-text-soft)]"
                placeholder="vous@exemple.com"
                disabled={isLoading}
                required
              />
            </div>

            <div>
              <label
                htmlFor="admin-password"
                className="block text-[10px] font-bold [font-family:var(--pf-font-body)] uppercase tracking-[0.2em] mb-3 ml-1 text-[var(--pf-red)]"
              >
                Mot de passe
              </label>
              <input
                id="admin-password"
                type="password"
                name="password"
                autoComplete="current-password"
                value={formData.password}
                onChange={handleChange}
                className="w-full px-6 py-4 rounded-lg bg-[var(--pf-ink)] border border-[var(--pf-line)] text-[var(--pf-text)] focus:border-[var(--pf-red)] outline-none transition-all placeholder-[var(--pf-text-soft)]"
                placeholder="••••••••"
                disabled={isLoading}
                required
              />
            </div>

            {error && (
              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                role="alert"
                className="pf-status-bad-soft text-[10px] font-bold text-center uppercase tracking-widest py-3 rounded-lg [font-family:var(--pf-font-body)]"
              >
                {error}
              </motion.p>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-5 rounded-[28px] bg-[var(--pf-red)] text-[var(--pf-on-red)] font-black uppercase tracking-widest text-sm shadow-xl shadow-[var(--pf-red)]/30 hover:bg-[var(--pf-coral)] hover:text-[var(--pf-ink)] transition-all active:scale-95 disabled:opacity-50 disabled:grayscale disabled:cursor-not-allowed [font-family:var(--pf-font-body)]"
            >
              {isLoading ? 'Vérification…' : "S'authentifier"}
            </button>
          </form>
        ) : challenge?.method === 'passkey' ? (
          <div className="space-y-6">
            <div className="rounded-2xl border border-[var(--pf-line)] bg-[var(--pf-ink)] px-5 py-4 text-xs leading-relaxed text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)]">
              <p>
                Cette connexion doit être confirmée avec votre passkey (empreinte, visage,
                code de l’appareil ou clé de sécurité).
              </p>
              {info && <p className="mt-2 font-bold text-[var(--pf-text)]">{info}</p>}
            </div>

            {error && (
              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                role="alert"
                className="pf-status-bad-soft text-[10px] font-bold text-center uppercase tracking-widest py-3 rounded-lg [font-family:var(--pf-font-body)]"
              >
                {error}
              </motion.p>
            )}

            <button
              type="button"
              onClick={handlePasskey}
              disabled={isLoading}
              className="w-full py-5 rounded-[28px] bg-[var(--pf-red)] text-[var(--pf-on-red)] font-black uppercase tracking-widest text-sm shadow-xl shadow-[var(--pf-red)]/30 hover:bg-[var(--pf-coral)] hover:text-[var(--pf-ink)] transition-all active:scale-95 disabled:opacity-50 disabled:grayscale disabled:cursor-not-allowed [font-family:var(--pf-font-body)]"
            >
              {isLoading ? 'Vérification…' : 'Utiliser ma passkey'}
            </button>

            <div className="flex flex-col gap-3 text-center">
              <button
                type="button"
                onClick={resetToCredentials}
                disabled={isLoading}
                className="text-[10px] font-bold uppercase tracking-widest text-[var(--pf-text-soft)] hover:text-[var(--pf-text)] transition-colors disabled:opacity-40 [font-family:var(--pf-font-body)]"
              >
                &larr; Revenir à la connexion
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleVerify} className="space-y-6">
            <div className="rounded-2xl border border-[var(--pf-line)] bg-[var(--pf-ink)] px-5 py-4 text-xs leading-relaxed text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)]">
              {challenge?.method === 'email' ? (
                <p>
                  Un code à 6 chiffres a été envoyé à{' '}
                  <strong className="text-[var(--pf-text)]">{challenge?.sentTo}</strong>. Il expire
                  dans 10 minutes.
                </p>
              ) : (
                <p>
                  Ouvrez votre application d’authentification (Google Authenticator, Authy,
                  1Password…) et saisissez le code à 6 chiffres.
                </p>
              )}
              {info && <p className="mt-2 font-bold text-[var(--pf-text)]">{info}</p>}
            </div>

            <div>
              <label
                htmlFor="admin-code"
                className="block text-[10px] font-bold [font-family:var(--pf-font-body)] uppercase tracking-[0.2em] mb-3 ml-1 text-[var(--pf-red)]"
              >
                Code de validation
              </label>
              <input
                id="admin-code"
                type="text"
                name="code"
                inputMode="numeric"
                autoComplete="one-time-code"
                value={code}
                onChange={(event) => setCode(event.target.value)}
                className="w-full px-6 py-4 rounded-lg bg-[var(--pf-ink)] border border-[var(--pf-line)] text-[var(--pf-text)] text-center text-2xl tracking-[0.4em] focus:border-[var(--pf-red)] outline-none transition-all placeholder-[var(--pf-text-soft)]"
                placeholder="000000"
                maxLength={12}
                disabled={isLoading}
                autoFocus
                required
              />
              <p className="mt-3 text-[10px] leading-relaxed text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)]">
                Vous pouvez aussi utiliser un code de secours (format XXXXX-XXXXX).
              </p>
            </div>

            {error && (
              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                role="alert"
                className="pf-status-bad-soft text-[10px] font-bold text-center uppercase tracking-widest py-3 rounded-lg [font-family:var(--pf-font-body)]"
              >
                {error}
              </motion.p>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-5 rounded-[28px] bg-[var(--pf-red)] text-[var(--pf-on-red)] font-black uppercase tracking-widest text-sm shadow-xl shadow-[var(--pf-red)]/30 hover:bg-[var(--pf-coral)] hover:text-[var(--pf-ink)] transition-all active:scale-95 disabled:opacity-50 disabled:grayscale disabled:cursor-not-allowed [font-family:var(--pf-font-body)]"
            >
              {isLoading ? 'Validation…' : 'Valider le code'}
            </button>

            <div className="flex flex-col gap-3 text-center">
              {challenge?.method === 'email' && (
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={isResending || isLoading}
                  className="text-[10px] font-bold uppercase tracking-widest text-[var(--pf-red)] hover:text-[var(--pf-coral)] transition-colors disabled:opacity-40 [font-family:var(--pf-font-body)]"
                >
                  {isResending ? 'Envoi…' : 'Renvoyer le code'}
                </button>
              )}
              {challenge?.passkeyAvailable && (
                <button
                  type="button"
                  onClick={handlePasskey}
                  disabled={isLoading}
                  className="text-[10px] font-bold uppercase tracking-widest text-[var(--pf-red)] hover:text-[var(--pf-coral)] transition-colors disabled:opacity-40 [font-family:var(--pf-font-body)]"
                >
                  Utiliser une passkey
                </button>
              )}
              <button
                type="button"
                onClick={resetToCredentials}
                disabled={isLoading}
                className="text-[10px] font-bold uppercase tracking-widest text-[var(--pf-text-soft)] hover:text-[var(--pf-text)] transition-colors disabled:opacity-40 [font-family:var(--pf-font-body)]"
              >
                &larr; Revenir à la connexion
              </button>
            </div>
          </form>
        )}

        <div className="mt-12 pt-8 border-t border-[var(--pf-line)] text-center">
          <a
            href="/"
            className="text-[10px] font-bold text-[var(--pf-text-soft)] hover:text-[var(--pf-red)] transition-colors uppercase tracking-[0.3em] [font-family:var(--pf-font-body)]"
          >
            &larr; Retour au portfolio
          </a>
        </div>
      </motion.div>
    </div>
  );
};

export default AdminLogin;
