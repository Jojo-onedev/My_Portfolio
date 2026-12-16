import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { startRegistration } from '@simplewebauthn/browser';
import {
  ShieldCheckIcon,
  ShieldExclamationIcon,
  RefreshIcon,
  LockClosedIcon,
  MailIcon,
  KeyIcon,
  ExclamationCircleIcon,
  CheckCircleIcon,
  DocumentDownloadIcon,
  ClipboardCopyIcon,
} from '@heroicons/react/outline';
import { adminFetch } from '../../../lib/api';
import { useAdminAuth } from '../../../context/AdminAuthContext';

const TYPE_LABELS = {
  admin_login_success: 'Connexion réussie',
  admin_login_failed: 'Mot de passe refusé',
  admin_login_forbidden: 'Compte non administrateur',
  admin_login_blocked: 'IP bloquée',
  admin_login_rate_limited: 'Trop de tentatives',
  admin_login_mfa_required: 'Second facteur demandé',
  admin_2fa_success: 'Second facteur validé',
  admin_2fa_failed: 'Second facteur refusé',
  admin_2fa_locked: 'Second facteur verrouillé',
  admin_2fa_enabled: '2FA activée',
  admin_2fa_disabled: '2FA désactivée',
  admin_2fa_backup_codes: 'Codes de secours',
  admin_api_unauthorized: 'API non autorisée',
  admin_api_forbidden: 'API interdite',
  admin_session_rejected: 'Session admin refusée',
  admin_mfa_setup_required: '2FA obligatoire non configurée',
  admin_logout: 'Déconnexion',
  admin_session_revoked: 'Session révoquée',
  admin_passkey_added: 'Passkey ajoutée',
  admin_passkey_renamed: 'Passkey renommée',
  admin_passkey_removed: 'Passkey supprimée',
  admin_passkey_failed: 'Échec passkey',
  admin_privacy_exported: 'Export RGPD généré',
  admin_privacy_deleted: 'Suppression RGPD effectuée',
  admin_privacy_rejected: 'Demande RGPD refusée',
  privacy_request_received: 'Demande RGPD reçue',
  admin_ip_blocked: 'IP bloquée (admin)',
  admin_ip_unblocked: 'IP débloquée (admin)',
  sebpay_webhook_rejected: 'Webhook SebPay rejeté',
  cron_unauthorized: 'Cron non autorisé',
};

const OUTCOME_STYLES = {
  success: 'text-[var(--pf-status-good)]',
  fail: 'text-[var(--pf-status-bad)]',
  blocked: 'text-[var(--pf-red)]',
};

const OUTCOME_LABELS = {
  success: 'Succès',
  fail: 'Échec',
  blocked: 'Bloqué',
};

function typeLabel(type) {
  return TYPE_LABELS[type] || type || 'Événement';
}

function formatDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' });
}

const EMPTY_STATS = {
  total24h: 0,
  successes24h: 0,
  failures24h: 0,
  blocked24h: 0,
  uniqueIps24h: 0,
  topCountries: [],
  topTypes: [],
  lastSuccess: null,
  lastEvent: null,
};

const SecurityManager = () => {
  const [events, setEvents] = useState([]);
  const [stats, setStats] = useState(EMPTY_STATS);
  const [blocks, setBlocks] = useState([]);
  const [retentionDays, setRetentionDays] = useState(90);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState(null);

  const [filters, setFilters] = useState({
    type: '',
    outcome: '',
    country: '',
    search: '',
    range: '7',
  });
  const [searchDraft, setSearchDraft] = useState('');

  const [twoFactor, setTwoFactor] = useState(null);
  const [totpSetup, setTotpSetup] = useState(null);
  const [totpCode, setTotpCode] = useState('');
  const [backupCodes, setBackupCodes] = useState([]);
  const [busy, setBusy] = useState('');
  const { refreshSecurityState } = useAdminAuth();

  const [alerts, setAlerts] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [passkeys, setPasskeys] = useState([]);
  const [passkeyMeta, setPasskeyMeta] = useState(null);
  const [passkeyName, setPasskeyName] = useState('');
  const [privacyRequests, setPrivacyRequests] = useState([]);
  const [privacyCounts, setPrivacyCounts] = useState({ pending: 0, completed: 0, rejected: 0 });
  const [privacyExport, setPrivacyExport] = useState(null);

  const [blockIp, setBlockIp] = useState('');
  const [blockMinutes, setBlockMinutes] = useState('60');
  const [blockReason, setBlockReason] = useState('');

  const requestRef = useRef(0);

  const notify = (type, message) => setFeedback({ type, message });

  useEffect(() => {
    const timer = setTimeout(() => {
      setFilters((previous) =>
        previous.search === searchDraft ? previous : { ...previous, search: searchDraft }
      );
    }, 400);
    return () => clearTimeout(timer);
  }, [searchDraft]);

  const load = useCallback(async () => {
    const requestId = requestRef.current + 1;
    requestRef.current = requestId;
    setLoading(true);

    try {
      const params = new URLSearchParams();
      params.set('limit', '300');
      if (filters.type) params.set('type', filters.type);
      if (filters.outcome) params.set('outcome', filters.outcome);
      if (filters.country) params.set('country', filters.country);
      if (filters.search) params.set('search', filters.search);
      if (filters.range) {
        const since = new Date(Date.now() - Number(filters.range) * 86400000);
        params.set('since', since.toISOString());
      }

      const response = await adminFetch(`/api/admin/security?${params.toString()}`);
      if (!response.ok) throw new Error('security_load_failed');

      const data = await response.json();
      if (requestRef.current !== requestId) return;

      setEvents(Array.isArray(data.events) ? data.events : []);
      setStats({ ...EMPTY_STATS, ...(data.stats || {}) });
      setBlocks(Array.isArray(data.blocks) ? data.blocks : []);
      setAlerts(data.alerts || null);
      if (data.retentionDays) setRetentionDays(data.retentionDays);
    } catch {
      if (requestRef.current === requestId) {
        notify('error', 'Impossible de charger le journal de sécurité.');
      }
    } finally {
      if (requestRef.current === requestId) setLoading(false);
    }
  }, [filters]);

  const loadTwoFactor = useCallback(async () => {
    try {
      const response = await adminFetch('/api/admin/security/two-factor');
      if (!response.ok) return;
      const data = await response.json();
      setTwoFactor(data.twoFactor || null);
    } catch {
      // non-blocking
    }
  }, []);

  const loadSessions = useCallback(async () => {
    try {
      const response = await adminFetch('/api/admin/security/sessions');
      if (!response.ok) return;
      const data = await response.json();
      setSessions(Array.isArray(data.sessions) ? data.sessions : []);
    } catch {
      // non-blocking
    }
  }, []);

  const loadPasskeys = useCallback(async () => {
    try {
      const response = await adminFetch('/api/admin/security/passkeys');
      if (!response.ok) return;
      const data = await response.json();
      setPasskeys(Array.isArray(data.passkeys) ? data.passkeys : []);
      setPasskeyMeta(data);
    } catch {
      // non-blocking
    }
  }, []);

  const loadPrivacyRequests = useCallback(async () => {
    try {
      const response = await adminFetch('/api/admin/privacy');
      if (!response.ok) return;
      const data = await response.json();
      setPrivacyRequests(Array.isArray(data.requests) ? data.requests : []);
      setPrivacyCounts(data.counts || { pending: 0, completed: 0, rejected: 0 });
    } catch {
      // non-blocking
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    loadTwoFactor();
    loadSessions();
    loadPasskeys();
    loadPrivacyRequests();
  }, [loadTwoFactor, loadSessions, loadPasskeys, loadPrivacyRequests]);

  const reloadAll = () => {
    load();
    loadTwoFactor();
    loadSessions();
    loadPasskeys();
    loadPrivacyRequests();
  };

  const postSecurity = async (payload) => {
    const response = await adminFetch('/api/admin/security', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || 'security_action_failed');
    if (Array.isArray(data.blocks)) setBlocks(data.blocks);
    return data;
  };

  const postTwoFactor = async (payload) => {
    const response = await adminFetch('/api/admin/security/two-factor', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.message || data.error || 'two_factor_failed');
    if (data.twoFactor) setTwoFactor(data.twoFactor);
    if (Array.isArray(data.backupCodes)) setBackupCodes(data.backupCodes);
    await loadTwoFactor();
    await refreshSecurityState();
    return data;
  };

  const handleBlock = async (event) => {
    event.preventDefault();
    if (!blockIp.trim()) return;

    setBusy('block');
    try {
      await postSecurity({
        action: 'block',
        ip: blockIp.trim(),
        minutes: Number(blockMinutes) || 60,
        reason: blockReason.trim(),
      });
      setBlockIp('');
      setBlockReason('');
      notify('success', 'Adresse IP bloquée.');
      await load();
    } catch {
      notify('error', 'Impossible de bloquer cette adresse IP.');
    } finally {
      setBusy('');
    }
  };

  const handleUnblock = async (ip) => {
    setBusy(`unblock:${ip}`);
    try {
      await postSecurity({ action: 'unblock', ip });
      notify('success', `Adresse ${ip} débloquée.`);
      await load();
    } catch {
      notify('error', 'Impossible de débloquer cette adresse.');
    } finally {
      setBusy('');
    }
  };

  const handleBeginTotp = async () => {
    setBusy('begin_totp');
    setFeedback(null);
    try {
      const data = await postTwoFactor({ action: 'begin_totp' });
      setTotpSetup({ secret: data.secret, uri: data.otpauthUri });
      setBackupCodes([]);
      setTotpCode('');
    } catch (error) {
      notify('error', error.message || "Impossible de préparer l'activation.");
    } finally {
      setBusy('');
    }
  };

  const handleConfirmTotp = async (event) => {
    event.preventDefault();
    if (!totpSetup?.secret) return;

    setBusy('enable_totp');
    try {
      await postTwoFactor({
        action: 'enable_totp',
        secret: totpSetup.secret,
        code: totpCode.trim(),
      });
      setTotpSetup(null);
      setTotpCode('');
      notify('success', 'Double authentification TOTP activée.');
    } catch (error) {
      notify('error', error.message || "Code invalide. Vérifiez l'heure de votre téléphone.");
    } finally {
      setBusy('');
    }
  };

  const handleEnableEmail = async () => {
    if (
      !window.confirm(
        'Activer la double authentification par code e-mail ? Un code sera demandé à chaque connexion.'
      )
    ) {
      return;
    }

    setBusy('enable_email');
    try {
      await postTwoFactor({ action: 'enable_email' });
      notify('success', 'Double authentification par e-mail activée.');
    } catch (error) {
      notify('error', error.message || "Impossible d'activer ce mode.");
    } finally {
      setBusy('');
    }
  };

  const handleRegenerateBackupCodes = async () => {
    if (!window.confirm('Régénérer les codes de secours ? Les anciens ne fonctionneront plus.')) {
      return;
    }

    setBusy('regenerate');
    try {
      await postTwoFactor({ action: 'regenerate_backup_codes' });
      notify('success', 'Nouveaux codes de secours générés.');
    } catch (error) {
      notify('error', error.message || 'Impossible de régénérer les codes.');
    } finally {
      setBusy('');
    }
  };

  const handleDisableTwoFactor = async () => {
    if (
      !window.confirm(
        'Désactiver la double authentification ? Votre compte sera de nouveau protégé par le seul mot de passe.'
      )
    ) {
      return;
    }

    setBusy('disable');
    try {
      await postTwoFactor({ action: 'disable' });
      setBackupCodes([]);
      setTotpSetup(null);
      notify('success', 'Double authentification désactivée.');
    } catch (error) {
      notify('error', error.message || 'Impossible de désactiver la 2FA.');
    } finally {
      setBusy('');
    }
  };

  const postPasskey = async (payload) => {
    const response = await adminFetch('/api/admin/security/passkeys', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.message || data.error || 'passkey_action_failed');
    if (Array.isArray(data.passkeys)) setPasskeys(data.passkeys);
    return data;
  };

  const handleRegisterPasskey = async () => {
    setBusy('register_passkey');
    setFeedback(null);
    try {
      const begin = await postPasskey({ action: 'begin_registration' });
      let attestation;
      try {
        attestation = await startRegistration({ optionsJSON: begin.options });
      } catch (error) {
        notify(
          'error',
          error?.name === 'NotAllowedError'
            ? 'Enregistrement de la passkey annulé ou délai dépassé.'
            : 'Impossible de créer une passkey sur cet appareil.'
        );
        return;
      }

      await postPasskey({
        action: 'finish_registration',
        challengeId: begin.challengeId,
        name: passkeyName.trim(),
        response: attestation,
      });
      setPasskeyName('');
      await refreshSecurityState();
      await Promise.all([loadPasskeys(), loadTwoFactor(), load()]);
      notify('success', 'Passkey enregistrée.');
    } catch (error) {
      notify('error', error.message || "Impossible d'enregistrer la passkey.");
    } finally {
      setBusy('');
    }
  };

  const handleRenamePasskey = async (id) => {
    const current = passkeys.find((item) => item.id === id);
    const name = window.prompt('Nouveau nom de la passkey', current?.name || '');
    if (name == null) return;

    setBusy(`rename_passkey:${id}`);
    try {
      await postPasskey({ action: 'rename', id, name });
      notify('success', 'Passkey renommée.');
    } catch (error) {
      notify('error', error.message || 'Impossible de renommer la passkey.');
    } finally {
      setBusy('');
    }
  };

  const handleDeletePasskey = async (id) => {
    if (!window.confirm('Supprimer cette passkey ? Elle ne pourra plus servir à vous connecter.')) {
      return;
    }

    setBusy(`delete_passkey:${id}`);
    try {
      await postPasskey({ action: 'delete', id });
      await refreshSecurityState();
      await Promise.all([loadPasskeys(), loadTwoFactor()]);
      notify('success', 'Passkey supprimée.');
    } catch (error) {
      notify('error', error.message || 'Impossible de supprimer la passkey.');
    } finally {
      setBusy('');
    }
  };

  const handleRevokeSession = async (id) => {
    if (!window.confirm('Révoquer cette session ? Elle devra se reconnecter immédiatement.')) {
      return;
    }

    setBusy(`revoke_session:${id}`);
    try {
      const response = await adminFetch(
        `/api/admin/security/sessions?id=${encodeURIComponent(id)}`,
        { method: 'DELETE' }
      );
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'session_revoke_failed');
      if (Array.isArray(data.sessions)) setSessions(data.sessions);
      notify('success', 'Session révoquée.');
    } catch (error) {
      notify('error', error.message || 'Impossible de révoquer cette session.');
    } finally {
      setBusy('');
    }
  };

  const downloadJson = (data, filename) => {
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: 'application/json;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handlePrivacyAction = async (request, action) => {
    if (!request?.id) return;

    if (action === 'delete') {
      const confirmed = window.confirm(
        `Supprimer ou anonymiser les données de ${request.email || 'cet acheteur'} ? Cette action est irréversible.`
      );
      if (!confirmed) return;
    }

    let note = '';
    if (action === 'reject') {
      const answer = window.prompt('Motif du refus (optionnel)', '');
      if (answer == null) return;
      note = answer;
    }

    setBusy(`privacy:${action}:${request.id}`);
    try {
      const response = await adminFetch('/api/admin/privacy', {
        method: 'POST',
        body: JSON.stringify({ action, id: request.id, note }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || data.error || 'privacy_action_failed');

      if (action === 'export') {
        setPrivacyExport(data.export || null);
        downloadJson(
          data.export || {},
          `export-donnees-${new Date().toISOString().slice(0, 10)}.json`
        );
        notify('success', 'Export généré et téléchargé. Pensez à le transmettre à l’acheteur.');
      } else if (action === 'delete') {
        const summary = data.summary || {};
        notify(
          'success',
          `Données supprimées/anonymisées : ${summary.ordersAnonymized || 0} commande(s), ${summary.subscribersRemoved || 0} abonné(s), ${summary.reviewsRemoved || 0} avis.`
        );
      } else {
        notify('success', 'Demande refusée et clôturée.');
      }

      await Promise.all([loadPrivacyRequests(), load()]);
    } catch (error) {
      notify('error', error.message || 'Impossible de traiter cette demande.');
    } finally {
      setBusy('');
    }
  };

  const copyText = async (value, label) => {
    try {
      await navigator.clipboard.writeText(value);
      notify('success', `${label} copié.`);
    } catch {
      notify('error', 'Copie impossible. Sélectionnez le texte manuellement.');
    }
  };

  const exportCsv = () => {
    const escape = (value) => `"${String(value == null ? '' : value).replace(/"/g, '""')}"`;
    const header = [
      'Date',
      'Type',
      'Résultat',
      'Email',
      'IP',
      'Pays',
      'Ville',
      'Route',
      'Raison',
      'Navigateur',
    ];

    const rows = events.map((event) => [
      event.at,
      typeLabel(event.type),
      OUTCOME_LABELS[event.outcome] || event.outcome,
      event.email,
      event.ip,
      event.country,
      event.city,
      event.path,
      event.reason,
      event.userAgent,
    ]);

    const csv = [header, ...rows]
      .map((row) => row.map(escape).join(','))
      .join('\r\n');

    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `securite-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const statCards = [
    {
      label: 'Événements (24 h)',
      value: stats.total24h,
      hint: `${stats.successes24h} succès`,
      tone: 'text-[var(--pf-text)]',
    },
    {
      label: 'Échecs (24 h)',
      value: stats.failures24h,
      hint: 'mots de passe, 2FA, API',
      tone: 'text-[var(--pf-status-bad)]',
    },
    {
      label: 'Blocages (24 h)',
      value: stats.blocked24h,
      hint: 'tentatives bloquées',
      tone: 'text-[var(--pf-red)]',
    },
    {
      label: 'IP uniques (24 h)',
      value: stats.uniqueIps24h,
      hint: 'sources distinctes',
      tone: 'text-[var(--pf-text)]',
    },
  ];

  const twoFactorEnabled = Boolean(twoFactor?.enabled);

  return (
    <div className="space-y-8">
      <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-3xl font-black uppercase tracking-tighter [font-family:var(--pf-font-display)] text-[var(--pf-text)]">
            Sécurité
          </h1>
          <p className="mt-2 max-w-2xl text-xs leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
            Journal des accès à l’administration, tentatives d’intrusion, localisation
            approximative (IP) et double authentification. Les IP sont indicatives : un VPN ou un
            réseau mobile peut les masquer.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={reloadAll}
            disabled={loading}
            className="flex items-center gap-2 rounded-[28px] border border-[var(--pf-line)] px-5 py-3 text-[10px] font-bold uppercase tracking-widest transition-all [font-family:var(--pf-font-body)] text-[var(--pf-text)] disabled:opacity-40"
          >
            <RefreshIcon className="h-4 w-4" />
            {loading ? 'Chargement…' : 'Actualiser'}
          </button>
          <button
            type="button"
            onClick={exportCsv}
            disabled={!events.length}
            className="flex items-center gap-2 rounded-[28px] border border-[var(--pf-line)] px-5 py-3 text-[10px] font-bold uppercase tracking-widest transition-all [font-family:var(--pf-font-body)] text-[var(--pf-text)] disabled:opacity-40"
          >
            <DocumentDownloadIcon className="h-4 w-4" />
            Exporter CSV
          </button>
        </div>
      </header>

      {alerts && (
        <div className="flex flex-wrap items-center gap-3 text-[10px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)]">
          <span className="text-[var(--pf-text-soft)]">Alertes de sécurité :</span>
          <span
            className={`rounded-full border px-3 py-1 ${
              alerts.email
                ? 'border-[var(--pf-status-good)]/40 text-[var(--pf-status-good)]'
                : 'border-[var(--pf-line)] text-[var(--pf-text-soft)]'
            }`}
          >
            E-mail {alerts.email ? 'configuré' : 'non configuré'}
          </span>
          <span
            className={`rounded-full border px-3 py-1 ${
              alerts.telegram
                ? 'border-[var(--pf-status-good)]/40 text-[var(--pf-status-good)]'
                : 'border-[var(--pf-line)] text-[var(--pf-text-soft)]'
            }`}
          >
            Telegram {alerts.telegram ? 'configuré' : 'non configuré'}
          </span>
        </div>
      )}

      {feedback && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-2xl border px-5 py-4 text-xs font-bold uppercase tracking-widest [font-family:var(--pf-font-body)]"
          style={{
            borderColor:
              feedback.type === 'success'
                ? 'rgba(21, 128, 61, 0.3)'
                : 'rgba(185, 28, 28, 0.3)',
            color:
              feedback.type === 'success'
                ? 'var(--pf-status-good)'
                : 'var(--pf-status-bad)',
            background:
              feedback.type === 'success'
                ? 'rgba(21, 128, 61, 0.08)'
                : 'rgba(185, 28, 28, 0.08)',
          }}
        >
          {feedback.type === 'success' ? (
            <CheckCircleIcon className="h-4 w-4 flex-shrink-0" />
          ) : (
            <ExclamationCircleIcon className="h-4 w-4 flex-shrink-0" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* Second factor */}
      <section className="rounded-[28px] border border-[var(--pf-line)] bg-[var(--pf-panel)] p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex items-start gap-4">
            <div className="rounded-2xl bg-[var(--pf-ink)] p-3 text-[var(--pf-red)]">
              {twoFactorEnabled ? (
                <ShieldCheckIcon className="h-6 w-6" />
              ) : (
                <ShieldExclamationIcon className="h-6 w-6" />
              )}
            </div>
            <div>
              <h2 className="text-lg font-black uppercase tracking-tighter [font-family:var(--pf-font-display)] text-[var(--pf-text)]">
                Double authentification (2FA)
              </h2>
              <p className="mt-1 max-w-xl text-xs leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                {twoFactorEnabled
                  ? `Activée via ${
                      twoFactor.method === 'email'
                        ? 'un code envoyé par e-mail'
                        : 'une application d’authentification (TOTP)'
                    }. ${twoFactor.backupCodeCount || 0} code(s) de secours restant(s).`
                  : 'Ajoutez un second facteur pour qu’un mot de passe volé ne suffise plus à entrer.'}
              </p>
              {twoFactor && !twoFactor.serverConfigured && (
                <p className="mt-2 text-[10px] font-bold uppercase tracking-widest text-[var(--pf-status-bad)] [font-family:var(--pf-font-body)]">
                  ADMIN_SECURITY_SECRET manquant côté serveur.
                </p>
              )}
              {twoFactor?.required && !twoFactorEnabled && (
                <p className="mt-2 text-[10px] font-bold uppercase tracking-widest text-[var(--pf-status-bad)] [font-family:var(--pf-font-body)]">
                  Obligatoire sur ce site : l’accès admin reste bloqué jusqu’à l’activation.
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            {twoFactorEnabled ? (
              <>
                <button
                  type="button"
                  onClick={handleRegenerateBackupCodes}
                  disabled={busy === 'regenerate'}
                  className="flex items-center gap-2 rounded-[28px] border border-[var(--pf-line)] px-5 py-3 text-[10px] font-bold uppercase tracking-widest text-[var(--pf-text)] disabled:opacity-40 [font-family:var(--pf-font-body)]"
                >
                  <KeyIcon className="h-4 w-4" />
                  Nouveaux codes
                </button>
                <button
                  type="button"
                  onClick={handleDisableTwoFactor}
                  disabled={busy === 'disable' || twoFactor?.required}
                  title={
                    twoFactor?.required
                      ? 'La double authentification est obligatoire sur ce site.'
                      : undefined
                  }
                  className="rounded-[28px] border border-[var(--pf-status-bad)] px-5 py-3 text-[10px] font-bold uppercase tracking-widest text-[var(--pf-status-bad)] disabled:opacity-40 [font-family:var(--pf-font-body)]"
                >
                  Désactiver
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={handleBeginTotp}
                  disabled={busy === 'begin_totp'}
                  className="flex items-center gap-2 rounded-[28px] bg-[var(--pf-red)] px-5 py-3 text-[10px] font-black uppercase tracking-widest text-[var(--pf-on-red)] shadow-lg shadow-[var(--pf-red)]/20 disabled:opacity-40 [font-family:var(--pf-font-body)]"
                >
                  <LockClosedIcon className="h-4 w-4" />
                  {busy === 'begin_totp' ? 'Préparation…' : 'Configurer TOTP'}
                </button>
                <button
                  type="button"
                  onClick={handleEnableEmail}
                  disabled={busy === 'enable_email' || !twoFactor?.emailConfigured}
                  className="flex items-center gap-2 rounded-[28px] border border-[var(--pf-line)] px-5 py-3 text-[10px] font-bold uppercase tracking-widest text-[var(--pf-text)] disabled:opacity-40 [font-family:var(--pf-font-body)]"
                >
                  <MailIcon className="h-4 w-4" />
                  {twoFactor?.emailConfigured ? 'Par e-mail' : 'E-mail non configuré'}
                </button>
              </>
            )}
          </div>
        </div>

        {totpSetup && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-6 rounded-2xl border border-[var(--pf-line)] bg-[var(--pf-ink)] p-5"
          >
            <p className="text-xs leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
              Dans votre application d’authentification, ajoutez un compte manuellement avec ce
              secret (ou utilisez l’URI). Puis saisissez le code à 6 chiffres pour confirmer.
            </p>

            <div className="mt-4 space-y-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-widest text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)]">
                  Secret
                </span>
                <div className="mt-1 flex items-center gap-3">
                  <code className="flex-1 break-all rounded-lg border border-[var(--pf-line)] bg-[var(--pf-panel)] px-3 py-2 text-xs text-[var(--pf-text)]">
                    {totpSetup.secret}
                  </code>
                  <button
                    type="button"
                    onClick={() => copyText(totpSetup.secret, 'Secret')}
                    className="rounded-lg border border-[var(--pf-line)] p-2 text-[var(--pf-text-soft)]"
                    aria-label="Copier le secret"
                  >
                    <ClipboardCopyIcon className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div>
                <span className="text-[10px] font-bold uppercase tracking-widest text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)]">
                  URI otpauth
                </span>
                <div className="mt-1 flex items-center gap-3">
                  <code className="flex-1 break-all rounded-lg border border-[var(--pf-line)] bg-[var(--pf-panel)] px-3 py-2 text-[10px] text-[var(--pf-text-soft)]">
                    {totpSetup.uri}
                  </code>
                  <button
                    type="button"
                    onClick={() => copyText(totpSetup.uri, 'URI')}
                    className="rounded-lg border border-[var(--pf-line)] p-2 text-[var(--pf-text-soft)]"
                    aria-label="Copier l’URI"
                  >
                    <ClipboardCopyIcon className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>

            <form onSubmit={handleConfirmTotp} className="mt-5 flex flex-col gap-3 sm:flex-row">
              <input
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                value={totpCode}
                onChange={(event) => setTotpCode(event.target.value)}
                placeholder="Code à 6 chiffres"
                maxLength={8}
                className="flex-1 rounded-lg border border-[var(--pf-line)] bg-[var(--pf-panel)] px-4 py-3 text-center text-lg tracking-[0.3em] text-[var(--pf-text)] outline-none focus:border-[var(--pf-red)]"
                required
              />
              <button
                type="submit"
                disabled={busy === 'enable_totp'}
                className="rounded-[28px] bg-[var(--pf-red)] px-6 py-3 text-[10px] font-black uppercase tracking-widest text-[var(--pf-on-red)] disabled:opacity-40 [font-family:var(--pf-font-body)]"
              >
                {busy === 'enable_totp' ? 'Validation…' : "Confirmer l'activation"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setTotpSetup(null);
                  setTotpCode('');
                }}
                className="rounded-[28px] border border-[var(--pf-line)] px-6 py-3 text-[10px] font-bold uppercase tracking-widest text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)]"
              >
                Annuler
              </button>
            </form>
          </motion.div>
        )}

        {backupCodes.length > 0 && (
          <div className="mt-6 rounded-2xl border border-[var(--pf-red)]/40 bg-[var(--pf-red)]/5 p-5">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-xs font-black uppercase tracking-widest text-[var(--pf-red)] [font-family:var(--pf-font-body)]">
                Codes de secours — à conserver maintenant
              </h3>
              <button
                type="button"
                onClick={() => copyText(backupCodes.join('\n'), 'Codes de secours')}
                className="flex items-center gap-2 rounded-lg border border-[var(--pf-line)] px-3 py-2 text-[10px] font-bold uppercase tracking-widest text-[var(--pf-text)] [font-family:var(--pf-font-body)]"
              >
                <ClipboardCopyIcon className="h-4 w-4" />
                Copier
              </button>
            </div>
            <p className="mt-2 text-[10px] leading-relaxed text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)]">
              Chaque code ne fonctionne qu’une seule fois. Ils ne seront plus affichés après avoir
              quitté cette page.
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {backupCodes.map((code) => (
                <code
                  key={code}
                  className="rounded-lg border border-[var(--pf-line)] bg-[var(--pf-panel)] px-3 py-2 text-center text-xs font-bold tracking-widest text-[var(--pf-text)]"
                >
                  {code}
                </code>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setBackupCodes([])}
              className="mt-4 text-[10px] font-bold uppercase tracking-widest text-[var(--pf-text-soft)] hover:text-[var(--pf-text)] [font-family:var(--pf-font-body)]"
            >
              J’ai sauvegardé mes codes
            </button>
          </div>
        )}
      </section>

      {/* Passkeys */}
      <section className="rounded-[28px] border border-[var(--pf-line)] bg-[var(--pf-panel)] p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex items-start gap-4">
            <div className="rounded-2xl bg-[var(--pf-ink)] p-3 text-[var(--pf-red)]">
              <KeyIcon className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-lg font-black uppercase tracking-tighter [font-family:var(--pf-font-display)] text-[var(--pf-text)]">
                Passkeys (WebAuthn)
              </h2>
              <p className="mt-1 max-w-2xl text-xs leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                Une passkey remplace le code à usage unique : empreinte, reconnaissance faciale,
                code de l’appareil ou clé de sécurité. Elle sert de second facteur après le mot de
                passe, ou de facteur principal si aucun autre 2FA n’est configuré.
              </p>
              {passkeyMeta?.serverConfigured === false && (
                <p className="mt-2 text-[10px] font-bold uppercase tracking-widest text-[var(--pf-status-bad)] [font-family:var(--pf-font-body)]">
                  ADMIN_SECURITY_SECRET manquant côté serveur.
                </p>
              )}
              {passkeyMeta?.serverConfigured && passkeyMeta?.webauthnConfigured === false && (
                <p className="mt-2 text-[10px] font-bold uppercase tracking-widest text-[var(--pf-status-bad)] [font-family:var(--pf-font-body)]">
                  Origine WebAuthn indisponible : configurez SITE_URL ou WEBAUTHN_ORIGIN.
                </p>
              )}
            </div>
          </div>

          <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
            <input
              type="text"
              value={passkeyName}
              onChange={(event) => setPasskeyName(event.target.value)}
              placeholder="Nom (ex. iPhone, YubiKey)"
              maxLength={60}
              className="w-full rounded-lg border border-[var(--pf-line)] bg-[var(--pf-ink)] px-3 py-3 text-xs text-[var(--pf-text)] outline-none placeholder-[var(--pf-text-soft)] focus:border-[var(--pf-red)] sm:w-56"
            />
            <button
              type="button"
              onClick={handleRegisterPasskey}
              disabled={
                busy === 'register_passkey' ||
                passkeyMeta?.serverConfigured === false ||
                passkeyMeta?.webauthnConfigured === false
              }
              className="flex items-center justify-center gap-2 rounded-[28px] bg-[var(--pf-red)] px-5 py-3 text-[10px] font-black uppercase tracking-widest text-[var(--pf-on-red)] shadow-lg shadow-[var(--pf-red)]/20 disabled:opacity-40 [font-family:var(--pf-font-body)]"
            >
              <KeyIcon className="h-4 w-4" />
              {busy === 'register_passkey' ? 'Enregistrement…' : 'Ajouter une passkey'}
            </button>
          </div>
        </div>

        {passkeys.length === 0 ? (
          <p className="mt-5 text-xs text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)]">
            Aucune passkey enregistrée pour ce compte.
          </p>
        ) : (
          <div className="mt-5 space-y-3">
            {passkeys.map((passkey) => (
              <div
                key={passkey.id}
                className="flex flex-col gap-3 rounded-2xl border border-[var(--pf-line)] px-4 py-3 text-xs [font-family:var(--pf-font-body)] sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="font-bold text-[var(--pf-text)]">{passkey.name}</p>
                  <p className="mt-1 text-[10px] text-[var(--pf-text-soft)]">
                    Ajoutée le {formatDate(passkey.createdAt)}
                    {passkey.lastUsedAt
                      ? ` — dernière utilisation ${formatDate(passkey.lastUsedAt)}`
                      : ' — jamais utilisée'}
                    {passkey.backedUp ? ' — synchronisée' : ''}
                  </p>
                </div>
                <div className="flex gap-4">
                  <button
                    type="button"
                    onClick={() => handleRenamePasskey(passkey.id)}
                    disabled={busy === `rename_passkey:${passkey.id}`}
                    className="text-[10px] font-bold uppercase tracking-widest text-[var(--pf-text)] disabled:opacity-40"
                  >
                    Renommer
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeletePasskey(passkey.id)}
                    disabled={busy === `delete_passkey:${passkey.id}`}
                    className="text-[10px] font-bold uppercase tracking-widest text-[var(--pf-status-bad)] disabled:opacity-40"
                  >
                    Supprimer
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Sessions & privacy requests */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-[28px] border border-[var(--pf-line)] bg-[var(--pf-panel)] p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-black uppercase tracking-tighter [font-family:var(--pf-font-display)] text-[var(--pf-text)]">
                Sessions actives
              </h2>
              <p className="mt-1 text-xs leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                Révoquez une session si vous ne reconnaissez pas l’appareil.
              </p>
            </div>
            <button
              type="button"
              onClick={loadSessions}
              className="rounded-full border border-[var(--pf-line)] px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)]"
            >
              Actualiser
            </button>
          </div>

          {sessions.length === 0 ? (
            <p className="mt-4 text-xs text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)]">
              Aucune session active enregistrée.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {sessions.map((session) => (
                <div
                  key={session.id}
                  className="rounded-2xl border border-[var(--pf-line)] px-4 py-3 text-xs [font-family:var(--pf-font-body)]"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-bold text-[var(--pf-text)]">
                        {session.current ? 'Session actuelle' : session.method || 'Session'}
                      </p>
                      <p className="mt-1 text-[10px] text-[var(--pf-text-soft)]">
                        {session.ip || 'IP inconnue'} — depuis le {formatDate(session.admittedAt)}
                      </p>
                      <p className="mt-1 text-[10px] text-[var(--pf-text-soft)]">
                        Expire le {formatDate(session.expiresAt)}
                      </p>
                      {session.userAgent && (
                        <p className="mt-1 break-all text-[10px] opacity-70">
                          {session.userAgent.slice(0, 160)}
                        </p>
                      )}
                    </div>
                    {!session.current && (
                      <button
                        type="button"
                        onClick={() => handleRevokeSession(session.id)}
                        disabled={busy === `revoke_session:${session.id}`}
                        className="whitespace-nowrap text-[10px] font-bold uppercase tracking-widest text-[var(--pf-status-bad)] disabled:opacity-40"
                      >
                        Révoquer
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-[28px] border border-[var(--pf-line)] bg-[var(--pf-panel)] p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-black uppercase tracking-tighter [font-family:var(--pf-font-display)] text-[var(--pf-text)]">
                Demandes de données (RGPD)
              </h2>
              <p className="mt-1 text-xs leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                {privacyCounts.pending || 0} en attente — {privacyCounts.completed || 0} traitée(s) —{' '}
                {privacyCounts.rejected || 0} refusée(s). Les demandes traitées sont pseudonymisées.
              </p>
            </div>
            <button
              type="button"
              onClick={loadPrivacyRequests}
              className="rounded-full border border-[var(--pf-line)] px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)]"
            >
              Actualiser
            </button>
          </div>

          {privacyRequests.length === 0 ? (
            <p className="mt-4 text-xs text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)]">
              Aucune demande reçue pour le moment.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {privacyRequests.map((request) => (
                <div
                  key={request.id}
                  className="rounded-2xl border border-[var(--pf-line)] px-4 py-3 text-xs [font-family:var(--pf-font-body)]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-bold text-[var(--pf-text)]">
                      {request.type === 'deletion' ? 'Suppression' : 'Export'} —{' '}
                      {request.status === 'pending'
                        ? 'en attente'
                        : request.status === 'completed'
                          ? 'traitée'
                          : 'refusée'}
                    </p>
                    <span className="text-[10px] text-[var(--pf-text-soft)]">
                      {formatDate(request.createdAt)}
                    </span>
                  </div>

                  {request.status === 'pending' ? (
                    <>
                      <p className="mt-1 text-[var(--pf-text-soft)]">
                        {request.email || '—'}
                        {request.orderRef ? ` — réf. ${request.orderRef}` : ''}
                      </p>
                      {request.message && (
                        <p className="mt-1 whitespace-pre-wrap text-[10px] leading-relaxed text-[var(--pf-text-soft)]">
                          {request.message}
                        </p>
                      )}
                      <div className="mt-3 flex flex-wrap gap-4">
                        <button
                          type="button"
                          onClick={() => handlePrivacyAction(request, 'export')}
                          disabled={busy === `privacy:export:${request.id}`}
                          className="text-[10px] font-bold uppercase tracking-widest text-[var(--pf-red)] disabled:opacity-40"
                        >
                          Générer l’export
                        </button>
                        {request.type === 'deletion' && (
                          <button
                            type="button"
                            onClick={() => handlePrivacyAction(request, 'delete')}
                            disabled={busy === `privacy:delete:${request.id}`}
                            className="text-[10px] font-bold uppercase tracking-widest text-[var(--pf-status-bad)] disabled:opacity-40"
                          >
                            Supprimer les données
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handlePrivacyAction(request, 'reject')}
                          disabled={busy === `privacy:reject:${request.id}`}
                          className="text-[10px] font-bold uppercase tracking-widest text-[var(--pf-text-soft)] disabled:opacity-40"
                        >
                          Refuser
                        </button>
                      </div>
                    </>
                  ) : (
                    <p className="mt-2 text-[10px] leading-relaxed text-[var(--pf-text-soft)]">
                      Traitée le {formatDate(request.processedAt)}
                      {request.resolutionNote ? ` — ${request.resolutionNote}` : ''}
                      {request.emailHash ? ` — empreinte ${request.emailHash.slice(0, 12)}…` : ''}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}

          {privacyExport && (
            <div className="mt-5 rounded-2xl border border-[var(--pf-line)] bg-[var(--pf-ink)] p-4">
              <div className="flex items-center justify-between gap-3">
                <p className="text-[10px] font-bold uppercase tracking-widest text-[var(--pf-text)] [font-family:var(--pf-font-body)]">
                  Dernier export — {privacyExport.subject}
                </p>
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      downloadJson(
                        privacyExport,
                        `export-donnees-${privacyExport.subject || 'acheteur'}.json`
                      )
                    }
                    className="text-[10px] font-bold uppercase tracking-widest text-[var(--pf-red)] [font-family:var(--pf-font-body)]"
                  >
                    Télécharger
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      copyText(JSON.stringify(privacyExport, null, 2), 'Export JSON')
                    }
                    className="text-[10px] font-bold uppercase tracking-widest text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)]"
                  >
                    Copier
                  </button>
                </div>
              </div>
              <p className="mt-2 text-[10px] text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)]">
                {privacyExport.orders?.length || 0} commande(s),{' '}
                {privacyExport.newsletter?.length || 0} abonnement(s) newsletter,{' '}
                {privacyExport.reviews?.length || 0} avis.
              </p>
            </div>
          )}
        </section>
      </div>

      {/* Stats */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {statCards.map((card) => (
          <div
            key={card.label}
            className="rounded-[24px] border border-[var(--pf-line)] bg-[var(--pf-panel)] p-5"
          >
            <p className="text-[10px] font-bold uppercase tracking-widest text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)]">
              {card.label}
            </p>
            <p className={`mt-2 text-3xl font-black tracking-tighter [font-family:var(--pf-font-display)] ${card.tone}`}>
              {card.value}
            </p>
            <p className="mt-1 text-[10px] text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)]">
              {card.hint}
            </p>
          </div>
        ))}
      </section>

      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        {/* Journal */}
        <section className="rounded-[28px] border border-[var(--pf-line)] bg-[var(--pf-panel)] p-6">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <h2 className="text-lg font-black uppercase tracking-tighter [font-family:var(--pf-font-display)] text-[var(--pf-text)]">
              Journal des accès
            </h2>
            <p className="text-[10px] uppercase tracking-widest text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)]">
              Rétention {retentionDays} jours
            </p>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <select
              value={filters.type}
              onChange={(event) =>
                setFilters((previous) => ({ ...previous, type: event.target.value }))
              }
              className="rounded-lg border border-[var(--pf-line)] bg-[var(--pf-ink)] px-3 py-2 text-xs text-[var(--pf-text)] outline-none focus:border-[var(--pf-red)]"
            >
              <option value="">Tous les types</option>
              {Object.entries(TYPE_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>

            <select
              value={filters.outcome}
              onChange={(event) =>
                setFilters((previous) => ({ ...previous, outcome: event.target.value }))
              }
              className="rounded-lg border border-[var(--pf-line)] bg-[var(--pf-ink)] px-3 py-2 text-xs text-[var(--pf-text)] outline-none focus:border-[var(--pf-red)]"
            >
              <option value="">Tous les résultats</option>
              <option value="success">Succès</option>
              <option value="fail">Échec</option>
              <option value="blocked">Bloqué</option>
            </select>

            <select
              value={filters.range}
              onChange={(event) =>
                setFilters((previous) => ({ ...previous, range: event.target.value }))
              }
              className="rounded-lg border border-[var(--pf-line)] bg-[var(--pf-ink)] px-3 py-2 text-xs text-[var(--pf-text)] outline-none focus:border-[var(--pf-red)]"
            >
              <option value="1">Dernières 24 h</option>
              <option value="7">7 derniers jours</option>
              <option value="30">30 derniers jours</option>
              <option value="">Tout</option>
            </select>

            <input
              type="search"
              value={searchDraft}
              onChange={(event) => setSearchDraft(event.target.value)}
              placeholder="IP, e-mail, ville…"
              className="rounded-lg border border-[var(--pf-line)] bg-[var(--pf-ink)] px-3 py-2 text-xs text-[var(--pf-text)] outline-none placeholder-[var(--pf-text-soft)] focus:border-[var(--pf-red)]"
            />
          </div>

          <div className="mt-4 overflow-x-auto">
            {loading ? (
              <p className="py-8 text-center text-xs text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)]">
                Chargement…
              </p>
            ) : events.length === 0 ? (
              <p className="py-8 text-center text-xs text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)]">
                Aucun événement pour ces filtres.
              </p>
            ) : (
              <table className="w-full min-w-[720px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-[var(--pf-line)] text-[10px] font-bold uppercase tracking-widest text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)]">
                    <th className="py-2 pr-3">Date</th>
                    <th className="py-2 pr-3">Événement</th>
                    <th className="py-2 pr-3">Résultat</th>
                    <th className="py-2 pr-3">Source</th>
                    <th className="py-2 pr-3">Compte</th>
                    <th className="py-2">Détail</th>
                  </tr>
                </thead>
                <tbody>
                  {events.map((event) => (
                    <tr
                      key={event.id || `${event.at}-${event.type}-${event.ip}`}
                      className="border-b border-[var(--pf-line)]/60 align-top text-xs [font-family:var(--pf-font-body)]"
                    >
                      <td className="whitespace-nowrap py-3 pr-3 text-[var(--pf-text-soft)]">
                        {formatDate(event.at)}
                      </td>
                      <td className="py-3 pr-3 font-bold text-[var(--pf-text)]">
                        {typeLabel(event.type)}
                      </td>
                      <td
                        className={`whitespace-nowrap py-3 pr-3 font-bold uppercase ${
                          OUTCOME_STYLES[event.outcome] || 'text-[var(--pf-text-soft)]'
                        }`}
                      >
                        {OUTCOME_LABELS[event.outcome] || event.outcome}
                      </td>
                      <td className="py-3 pr-3 text-[var(--pf-text-soft)]">
                        <div className="font-mono text-[11px] text-[var(--pf-text)]">
                          {event.ip || '—'}
                        </div>
                        <div>
                          {[event.city, event.country].filter(Boolean).join(', ') || '—'}
                        </div>
                      </td>
                      <td className="py-3 pr-3 text-[var(--pf-text-soft)]">
                        {event.email || '—'}
                      </td>
                      <td className="py-3 text-[var(--pf-text-soft)]">
                        <div>{event.reason || '—'}</div>
                        <div className="text-[10px] opacity-70">{event.path || ''}</div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </section>

        {/* Blocks */}
        <section className="space-y-6">
          <div className="rounded-[28px] border border-[var(--pf-line)] bg-[var(--pf-panel)] p-6">
            <h2 className="text-lg font-black uppercase tracking-tighter [font-family:var(--pf-font-display)] text-[var(--pf-text)]">
              Bloquer une IP
            </h2>
            <p className="mt-1 text-xs leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
              Un blocage s’applique à la page de connexion admin. Utilisez-le avec prudence : des
              utilisateurs légitimes peuvent partager une IP (réseau mobile, bureau).
            </p>

            <form onSubmit={handleBlock} className="mt-4 space-y-3">
              <input
                type="text"
                value={blockIp}
                onChange={(event) => setBlockIp(event.target.value)}
                placeholder="Adresse IP (ex. 203.0.113.10)"
                className="w-full rounded-lg border border-[var(--pf-line)] bg-[var(--pf-ink)] px-3 py-2 text-xs text-[var(--pf-text)] outline-none placeholder-[var(--pf-text-soft)] focus:border-[var(--pf-red)]"
                required
              />
              <div className="flex gap-3">
                <select
                  value={blockMinutes}
                  onChange={(event) => setBlockMinutes(event.target.value)}
                  className="rounded-lg border border-[var(--pf-line)] bg-[var(--pf-ink)] px-3 py-2 text-xs text-[var(--pf-text)] outline-none focus:border-[var(--pf-red)]"
                >
                  <option value="60">1 heure</option>
                  <option value="1440">24 heures</option>
                  <option value="10080">7 jours</option>
                  <option value="43200">30 jours</option>
                </select>
                <input
                  type="text"
                  value={blockReason}
                  onChange={(event) => setBlockReason(event.target.value)}
                  placeholder="Motif (optionnel)"
                  className="flex-1 rounded-lg border border-[var(--pf-line)] bg-[var(--pf-ink)] px-3 py-2 text-xs text-[var(--pf-text)] outline-none placeholder-[var(--pf-text-soft)] focus:border-[var(--pf-red)]"
                />
              </div>
              <button
                type="submit"
                disabled={busy === 'block'}
                className="w-full rounded-[28px] bg-[var(--pf-red)] px-5 py-3 text-[10px] font-black uppercase tracking-widest text-[var(--pf-on-red)] disabled:opacity-40 [font-family:var(--pf-font-body)]"
              >
                {busy === 'block' ? 'Blocage…' : "Bloquer l'adresse"}
              </button>
            </form>
          </div>

          <div className="rounded-[28px] border border-[var(--pf-line)] bg-[var(--pf-panel)] p-6">
            <h2 className="text-lg font-black uppercase tracking-tighter [font-family:var(--pf-font-display)] text-[var(--pf-text)]">
              Blocages actifs
            </h2>
            {blocks.length === 0 ? (
              <p className="mt-3 text-xs text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)]">
                Aucun blocage actif.
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {blocks.map((block) => (
                  <div
                    key={`${block.ip}-${block.until}`}
                    className="rounded-xl border border-[var(--pf-line)] px-4 py-3 text-xs [font-family:var(--pf-font-body)]"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-mono text-[var(--pf-text)]">{block.ip}</span>
                      <button
                        type="button"
                        onClick={() => handleUnblock(block.ip)}
                        disabled={busy === `unblock:${block.ip}`}
                        className="text-[10px] font-bold uppercase tracking-widest text-[var(--pf-red)] disabled:opacity-40"
                      >
                        Débloquer
                      </button>
                    </div>
                    <p className="mt-1 text-[10px] text-[var(--pf-text-soft)]">
                      Jusqu’au {formatDate(block.until)}
                      {block.reason ? ` — ${block.reason}` : ''}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {(stats.topCountries || []).length > 0 && (
            <div className="rounded-[28px] border border-[var(--pf-line)] bg-[var(--pf-panel)] p-6">
              <h2 className="text-lg font-black uppercase tracking-tighter [font-family:var(--pf-font-display)] text-[var(--pf-text)]">
                Pays (24 h)
              </h2>
              <ul className="mt-3 space-y-2 text-xs [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                {stats.topCountries.map((country) => (
                  <li key={country.label} className="flex items-center justify-between gap-3">
                    <span>{country.label}</span>
                    <span className="font-bold text-[var(--pf-text)]">{country.count}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

export default SecurityManager;
