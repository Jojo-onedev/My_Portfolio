import React, { useState, useLayoutEffect } from 'react';
import { motion } from 'framer-motion';

const Loader = () => {
  const [mounted, setMounted] = useState(false);

  useLayoutEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMounted(true);
    const timer = setTimeout(() => {
      // Loader auto-hides after 2s
    }, 2000);
    return () => clearTimeout(timer);
  }, []);

  if (!mounted) return null;

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center overflow-hidden transition-colors duration-500"
      style={{ background: 'var(--pf-ink)', color: 'var(--pf-text)' }}
    >
      {/* Background Accents */}
      <div
        className="absolute top-1/4 left-1/4 w-96 h-96 blur-[120px] rounded-full animate-pulse"
        style={{ background: 'var(--pf-red)', opacity: 0.1 }}
      />
      <div
        className="absolute bottom-1/4 right-1/4 w-96 h-96 blur-[120px] rounded-full animate-pulse delay-1000"
        style={{ background: 'var(--pf-red)', opacity: 0.05 }}
      />

      <div className="w-full max-w-sm px-10 relative z-10 text-center">
        {/* Logo/Brand */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1, ease: 'easeOut' }}
          className="mb-12"
        >
          <h1 className="text-5xl font-black tracking-tighter mb-4 [font-family:var(--pf-font-display)]" style={{ color: 'var(--pf-text)' }}>
            Jonathan<span style={{ color: 'var(--pf-red)' }}>.</span>
          </h1>
          <p className="font-bold uppercase tracking-[0.4em] text-[10px] [font-family:var(--pf-font-body)]" style={{ color: 'var(--pf-text-soft)' }}>
            Portfolio Expérience
          </p>
        </motion.div>

        {/* Progress Bar Container */}
        <div
          className="relative h-[2px] w-full rounded-full overflow-hidden mb-8"
          style={{ background: 'var(--pf-line)' }}
        >
          <motion.div
            initial={{ width: '0%' }}
            animate={{ width: '100%' }}
            transition={{ duration: 2.5, ease: [0.65, 0, 0.35, 1] }}
            className="h-full rounded-full"
            style={{
              background: 'var(--pf-red)',
              boxShadow: '0 0 20px var(--pf-red)',
            }}
          />
        </div>

        {/* Loading Text */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.5, delay: 0.5 }}
          className="space-y-2"
        >
          <div className="text-xs font-black uppercase tracking-widest animate-pulse [font-family:var(--pf-font-body)]" style={{ color: 'var(--pf-text)' }}>
            Initialisation...
          </div>
          <p className="text-[10px] font-light leading-relaxed [font-family:var(--pf-font-body)]" style={{ color: 'var(--pf-text-soft)' }}>
            Optimisation des interfaces pour votre navigateur
          </p>
        </motion.div>
      </div>
    </div>
  );
};

export default Loader;
