import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAdminAuth } from '../../../context/AdminAuthContext';
import { motion } from 'framer-motion';

const AdminLogin = () => {
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    username: '', // Honeypot field (hidden from users)
  });
  const [attempts, setAttempts] = useState(0);
  const [lockoutUntil, setLockoutUntil] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const { login } = useAdminAuth();
  const navigate = useNavigate();

  const [isLocked, setIsLocked] = useState(false);

  useEffect(() => {
    const checkLockout = () => setIsLocked(Date.now() < lockoutUntil);
    checkLockout();
    const interval = setInterval(checkLockout, 1000);
    return () => clearInterval(interval);
  }, [lockoutUntil]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    // 1. Bot Detection (Honeypot)
    if (formData.username) {
      console.warn('Bot detected');
      return; // Silent fail for bots
    }

    // 2. Brute-force Check (Rate Limiting)
    const now = Date.now();
    if (now < lockoutUntil) {
      const remainingSeconds = Math.ceil((lockoutUntil - now) / 1000);
      setError(`Trop de tentatives. Réessayez dans ${remainingSeconds}s.`);
      return;
    }

    setIsLoading(true);

    // 3. Request Throttling (Artificial Delay)
    await new Promise((resolve) => setTimeout(resolve, 1200));

    const result = await login(formData.email, formData.password);

    if (result.ok) {
      navigate('/admin/dashboard');
      setIsLoading(false);
      return;
    }

    if (result.reason === 'not_admin') {
      setError('Ce compte n’est pas autorisé à administrer ce site.');
      setIsLoading(false);
      return;
    }

    const newAttempts = attempts + 1;
    setAttempts(newAttempts);

    if (newAttempts >= 3) {
      setLockoutUntil(Date.now() + 30000); // 30s lockout
      setAttempts(0);
      setError('Accès bloqué pendant 30 secondes (trop d\'erreurs).');
    } else {
      setError('Identifiants invalides');
    }

    setIsLoading(false);
  };

  return (
    <div className="min-h-screen bg-[var(--pf-ink)] text-[var(--pf-text)] flex items-center justify-center p-6 transition-colors duration-500 [font-family:var(--pf-font-body)]">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md border border-[var(--pf-line)] bg-[var(--pf-panel)] rounded-[28px] p-12"
      >
        <div className="text-center mb-10">
          <h1 className="text-3xl font-black [font-family:var(--pf-font-display)] tracking-tighter text-[var(--pf-text)] mb-2 uppercase">Admin Access</h1>
          <p className="text-[var(--pf-text-soft)] font-light text-sm uppercase tracking-widest">Maîtrisez votre présence numérique</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Honeypot field - Catch automated bots */}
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
            <label htmlFor="admin-email" className="block text-[10px] font-bold [font-family:var(--pf-font-body)] uppercase tracking-[0.2em] mb-3 ml-1 text-[var(--pf-red)]">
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
              disabled={isLoading || isLocked}
              required
            />
          </div>

          <div>
            <label htmlFor="admin-password" className="block text-[10px] font-bold [font-family:var(--pf-font-body)] uppercase tracking-[0.2em] mb-3 ml-1 text-[var(--pf-red)]">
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
              disabled={isLoading || isLocked}
              required
            />
          </div>

          {error && (
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              role="alert"
              className="text-red-400 text-[10px] font-bold text-center uppercase tracking-widest bg-red-400/10 py-3 rounded-lg [font-family:var(--pf-font-body)]"
            >
              {error}
            </motion.p>
          )}

          <button
            type="submit"
            disabled={isLoading || isLocked}
            className="w-full py-5 rounded-[28px] bg-[var(--pf-red)] text-[var(--pf-paper)] font-black uppercase tracking-widest text-sm shadow-xl shadow-[var(--pf-red)]/30 hover:bg-[var(--pf-coral)] hover:text-[var(--pf-ink)] transition-all active:scale-95 disabled:opacity-50 disabled:grayscale disabled:cursor-not-allowed [font-family:var(--pf-font-body)]"
          >
            {isLoading ? 'Vérification…' : "S'authentifier"}
          </button>
        </form>

        <div className="mt-12 pt-8 border-t border-[var(--pf-line)] text-center">
          <a href="/" className="text-[10px] font-bold text-[var(--pf-text-soft)] hover:text-[var(--pf-red)] transition-colors uppercase tracking-[0.3em] [font-family:var(--pf-font-body)]">
            &larr; Retour au portfolio
          </a>
        </div>
      </motion.div>
    </div>
  );
};

export default AdminLogin;
