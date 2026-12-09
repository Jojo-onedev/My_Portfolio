import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  PlusIcon,
  PencilIcon,
  TrashIcon,
  ChevronUpIcon,
  ChevronDownIcon,
} from '@heroicons/react/outline';
import { adminFetch } from '../../../lib/api';
import { formatPrice, getMinimumCheckoutAmount } from '../../../utils/currency';
import { slugify } from '../../../utils/slug';

const EMPTY_PRODUCT = {
  title: '',
  slug: '',
  subtitle: '',
  description: '',
  image: '',
  price: '',
  oldPrice: '',
  currency: 'XOF',
  level: 'all',
  duration: '',
  modules: '',
  format: '',
  highlights: '',
  paymentLink: '',
  accessLink: '',
  status: 'draft',
  order: 0,
  featured: false,
};

/** Build a unique id outside of the render phase (React purity rule). */
const createProductId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

const FIELDS = [
  { key: 'title', label: 'Titre', type: 'text', required: true, full: true, placeholder: 'Ex : Lancer et vendre sa première formation en ligne' },
  { key: 'slug', label: 'Slug (URL)', type: 'text', placeholder: 'Généré depuis le titre si vide' },
  { key: 'subtitle', label: 'Accroche', type: 'text', full: true, placeholder: 'Une phrase qui résume la promesse de la formation' },
  { key: 'description', label: 'Description', type: 'textarea', rows: 5, full: true, placeholder: 'Décrivez la formation, le public visé et les résultats attendus…' },
  { key: 'image', label: 'Image de couverture (URL)', type: 'text', full: true, placeholder: 'https://…' },
  { key: 'price', label: 'Prix', type: 'number', placeholder: 'Ex : 25000' },
  { key: 'oldPrice', label: 'Ancien prix (barré)', type: 'number', placeholder: 'Facultatif' },
  { key: 'currency', label: 'Devise', type: 'select', options: [['XOF', 'FCFA (XOF)'], ['XAF', 'FCFA (XAF)'], ['EUR', 'Euro']] },
  { key: 'level', label: 'Niveau', type: 'select', options: [['beginner', 'Débutant'], ['intermediate', 'Intermédiaire'], ['advanced', 'Avancé'], ['all', 'Tous niveaux']] },
  { key: 'duration', label: 'Durée', type: 'text', placeholder: 'Ex : 6 semaines' },
  { key: 'modules', label: 'Nombre de modules', type: 'number', placeholder: 'Ex : 8' },
  { key: 'format', label: 'Format', type: 'text', placeholder: 'Ex : Vidéo + PDF + groupe privé' },
  { key: 'highlights', label: 'Programme (une ligne = un point)', type: 'textarea', rows: 4, full: true, placeholder: 'Module 1 : …\nModule 2 : …' },
  { key: 'paymentLink', label: 'Lien de paiement de secours (facultatif)', type: 'text', full: true, placeholder: 'Utilisé si SebPay est indisponible' },
  { key: 'accessLink', label: 'Lien d’accès à la formation (privé)', type: 'text', full: true, placeholder: 'Google Drive, Notion, espace membre… jamais affiché publiquement' },
  { key: 'status', label: 'Statut', type: 'select', options: [['published', 'Publié'], ['draft', 'Brouillon']] },
  { key: 'order', label: 'Ordre d’affichage', type: 'number', placeholder: '0' },
  { key: 'featured', label: 'Mettre en avant', type: 'checkbox', full: true },
];

const ShopManager = () => {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState({ ...EMPTY_PRODUCT });
  const [resendSessionId, setResendSessionId] = useState('');
  const [resendEmail, setResendEmail] = useState('');
  const [resending, setResending] = useState(false);
  const [resendFeedback, setResendFeedback] = useState(null);
  const [orders, setOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [ordersError, setOrdersError] = useState('');
  const [ordersFeedback, setOrdersFeedback] = useState(null);
  const [refreshingOrders, setRefreshingOrders] = useState(false);
  const [busyOrder, setBusyOrder] = useState('');
  const [accessBusy, setAccessBusy] = useState('');
  const [orderSearch, setOrderSearch] = useState('');
  const [orderPaymentFilter, setOrderPaymentFilter] = useState('');
  const [orderDeliveryFilter, setOrderDeliveryFilter] = useState('');
  const [orderFrom, setOrderFrom] = useState('');
  const [orderTo, setOrderTo] = useState('');
  const [coupons, setCoupons] = useState([]);
  const [couponsLoading, setCouponsLoading] = useState(false);
  const [couponForm, setCouponForm] = useState({ code: '', type: 'percent', value: '', maxUses: '', expiresAt: '', active: true });
  const [couponFeedback, setCouponFeedback] = useState(null);
  const [auditEntries, setAuditEntries] = useState([]);
  const [auditLoading, setAuditLoading] = useState(false);
  const [noteDrafts, setNoteDrafts] = useState({});
  const [shopTab, setShopTab] = useState('products');
  const [totalVisits, setTotalVisits] = useState(0);

  const minimumPrice = getMinimumCheckoutAmount(formData.currency);

  const loadOrders = useCallback(async ({ refresh = false, silent = false, filters = null } = {}) => {
    if (refresh) setRefreshingOrders(true);
    else if (!silent) setOrdersLoading(true);
    setOrdersError('');

    try {
      const f = filters || {
        search: orderSearch,
        paymentStatus: orderPaymentFilter,
        deliveryStatus: orderDeliveryFilter,
        from: orderFrom,
        to: orderTo,
      };
      const params = new URLSearchParams();
      if (refresh) params.set('refresh', '1');
      if (f.search) params.set('search', f.search);
      if (f.paymentStatus) params.set('paymentStatus', f.paymentStatus);
      if (f.deliveryStatus) params.set('deliveryStatus', f.deliveryStatus);
      if (f.from) params.set('from', f.from);
      if (f.to) params.set('to', f.to);
      const qs = params.toString();
      const res = await adminFetch(`/api/admin/shop/orders${qs ? `?${qs}` : ''}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || 'Impossible de charger les commandes.');
      setOrders(Array.isArray(data.orders) ? data.orders : []);
    } catch (error) {
      setOrdersError(error.message || 'Impossible de charger les commandes.');
    } finally {
      setOrdersLoading(false);
      setRefreshingOrders(false);
    }
  }, [orderSearch, orderPaymentFilter, orderDeliveryFilter, orderFrom, orderTo]);

  useEffect(() => {
    let active = true;

    const loadProducts = async () => {
      setLoading(true);
      try {
        const res = await adminFetch('/api/admin/shop/products');
        if (res.ok) {
          const data = await res.json();
          if (active) setProducts(Array.isArray(data.products) ? data.products : []);
        }
      } catch {
        // Keep the empty state
      } finally {
        if (active) setLoading(false);
      }
    };

    loadProducts();
    return () => { active = false; };
  }, []);

  const loadCoupons = useCallback(async () => {
    setCouponsLoading(true);
    try {
      const res = await adminFetch('/api/admin/shop/coupons');
      const data = await res.json().catch(() => ({}));
      if (res.ok) setCoupons(Array.isArray(data.coupons) ? data.coupons : []);
    } catch {
      // ignore
    } finally {
      setCouponsLoading(false);
    }
  }, []);

  const loadAudit = useCallback(async () => {
    setAuditLoading(true);
    try {
      const res = await adminFetch('/api/admin/audit');
      const data = await res.json().catch(() => ({}));
      if (res.ok) setAuditEntries(Array.isArray(data.entries) ? data.entries : []);
    } catch {
      // ignore
    } finally {
      setAuditLoading(false);
    }
  }, []);

  const createCoupon = async (e) => {
    e.preventDefault();
    setCouponFeedback(null);
    const code = String(couponForm.code || '').trim().toUpperCase();
    if (!code) {
      setCouponFeedback({ type: 'error', message: 'Code requis.' });
      return;
    }
    try {
      const payload = {
        code,
        type: couponForm.type,
        value: Number(couponForm.value) || 0,
        maxUses: Number(couponForm.maxUses) || 0,
        expiresAt: couponForm.expiresAt || '',
        active: couponForm.active,
      };
      const next = [...coupons, payload];
      const res = await adminFetch('/api/admin/shop/coupons', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: next }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || 'Erreur');
      setCoupons(Array.isArray(data.coupons) ? data.coupons : next);
      setCouponForm({ code: '', type: 'percent', value: '', maxUses: '', expiresAt: '', active: true });
      setCouponFeedback({ type: 'success', message: 'Code promo créé.' });
    } catch (error) {
      setCouponFeedback({ type: 'error', message: error.message });
    }
  };

  const deleteCoupon = async (code) => {
    try {
      const res = await adminFetch(`/api/admin/shop/coupons?code=${encodeURIComponent(code)}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Erreur');
      setCoupons((prev) => prev.filter((c) => c.code !== code));
    } catch (error) {
      setCouponFeedback({ type: 'error', message: error.message });
    }
  };

  useEffect(() => {
    Promise.resolve().then(() => loadOrders());
    Promise.resolve().then(() => loadCoupons());
    Promise.resolve().then(() => loadAudit());
  }, [loadOrders, loadCoupons, loadAudit]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await adminFetch('/api/analytics/stats');
        const data = await res.json().catch(() => ({}));
        const total = data?.stats?.[0]?.value;
        if (active && total) setTotalVisits(parseInt(String(total).replace(/\s/g, ''), 10) || 0);
      } catch {
        // ignore
      }
    })();
    return () => { active = false; };
  }, []);

  const sortedProducts = useMemo(
    () => [...products].sort((a, b) => {
      const orderA = Number(a.order) || 0;
      const orderB = Number(b.order) || 0;
      if (orderA !== orderB) return orderA - orderB;
      return String(a.title || '').localeCompare(String(b.title || ''));
    }),
    [products]
  );

  const openModal = (product = null) => {
    if (product) {
      setEditingId(product.id);
      setFormData({
        ...EMPTY_PRODUCT,
        ...product,
        oldPrice: product.oldPrice ?? '',
        modules: product.modules ?? '',
        highlights: Array.isArray(product.highlights) ? product.highlights.join('\n') : (product.highlights || ''),
      });
    } else {
      setEditingId(null);
      setFormData({ ...EMPTY_PRODUCT, order: products.length });
    }
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingId(null);
    setFormData({ ...EMPTY_PRODUCT });
  };

  const handleSubmit = (event) => {
    event.preventDefault();

    if (!String(formData.title || '').trim()) {
      alert('Le titre est obligatoire.');
      return;
    }

    const priceValue = Number(formData.price) || 0;
    if (minimumPrice && priceValue > 0 && priceValue < minimumPrice) {
      alert(
        `Le prix minimum pour un paiement Mobile Money est de ${formatPrice(
          minimumPrice,
          formData.currency,
          'fr'
        )}.`
      );
      return;
    }

    const nextProduct = {
      ...formData,
      id: editingId || createProductId(),
      title: String(formData.title).trim(),
      slug: slugify(formData.slug || formData.title),
      price: Number(formData.price) || 0,
      oldPrice: formData.oldPrice === '' ? null : Number(formData.oldPrice),
      modules: formData.modules === '' ? null : Number(formData.modules),
      order: formData.order === '' ? 0 : Number(formData.order),
      highlights: String(formData.highlights || '')
        .split('\n')
        .map((item) => item.trim())
        .filter(Boolean),
    };

    setProducts((current) => (
      editingId
        ? current.map((item) => (item.id === editingId ? nextProduct : item))
        : [...current, nextProduct]
    ));
    setDirty(true);
    closeModal();
  };

  const handleDelete = (product) => {
    if (!window.confirm(`Supprimer « ${product.title} » ?`)) return;
    setProducts((current) => current.filter((item) => item.id !== product.id));
    setDirty(true);
  };

  const moveProduct = (product, direction) => {
    const list = [...sortedProducts];
    const index = list.findIndex((item) => item.id === product.id);
    const targetIndex = index + direction;

    if (index === -1 || targetIndex < 0 || targetIndex >= list.length) return;

    [list[index], list[targetIndex]] = [list[targetIndex], list[index]];
    setProducts(list.map((item, position) => ({ ...item, order: position })));
    setDirty(true);
  };

  const saveAll = async () => {
    setSaving(true);
    setFeedback(null);

    try {
      const res = await adminFetch('/api/admin/shop/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: products }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Échec de l’enregistrement.');

      if (Array.isArray(data.products)) setProducts(data.products);
      setDirty(false);
      setFeedback({ type: 'success', message: 'Boutique enregistrée avec succès.' });
    } catch (error) {
      setFeedback({ type: 'error', message: error.message || 'Erreur lors de l’enregistrement.' });
    } finally {
      setSaving(false);
    }
  };

  const resendAccessEmail = async (event) => {
    event.preventDefault();
    const sessionId = resendSessionId.trim();
    if (!sessionId) {
      setResendFeedback({ type: 'error', message: 'Collez l’ID de session SebPay (checkout_session_id).' });
      return;
    }

    setResending(true);
    setResendFeedback(null);
    try {
      const res = await adminFetch('/api/admin/shop/deliver', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId,
          ...(resendEmail.trim() ? { to: resendEmail.trim() } : {}),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || data.error || "L'e-mail n'a pas pu être envoyé.");
      }
      setResendFeedback({
        type: 'success',
        message: `Accès envoyés à ${data.to || resendEmail || 'l’acheteur'} (${data.productTitle || 'formation'}).`,
      });
      setResendSessionId('');
      setResendEmail('');
      void loadOrders({ silent: true });
    } catch (error) {
      setResendFeedback({ type: 'error', message: error.message || "L'e-mail n'a pas pu être envoyé." });
    } finally {
      setResending(false);
    }
  };

  const resendOrder = async (order) => {
    if (!order?.sessionId) return;
    setBusyOrder(order.sessionId);
    setOrdersFeedback(null);

    try {
      const res = await adminFetch('/api/admin/shop/deliver', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId: order.sessionId }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || data.error || "L'e-mail n'a pas pu être envoyé.");
      }
      setOrdersFeedback({
        type: 'success',
        message: `Accès renvoyés à ${data.to || order.buyerEmail || 'l’acheteur'} (${data.productTitle || order.productTitle || 'formation'}).`,
      });
    } catch (error) {
      setOrdersFeedback({
        type: 'error',
        message: error.message || "L'e-mail n'a pas pu être envoyé.",
      });
    } finally {
      setBusyOrder('');
      void loadOrders({ silent: true });
    }
  };

  const refreshPayments = async () => {
    setOrdersFeedback(null);
    await loadOrders({ refresh: true });
  };

  const runDeliveryRetries = async () => {
    setOrdersFeedback(null);
    setRefreshingOrders(true);
    try {
      const res = await adminFetch('/api/admin/shop/retry-deliveries', {
        method: 'POST',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || data.error || 'Impossible de lancer les relances.');
      }
      const sent = (data.results || []).filter((r) => r.status === 'sent').length;
      const failed = (data.results || []).filter((r) => r.status === 'failed').length;
      const parts = [
        `Relances : ${data.retried ?? 0} commande(s) vérifiée(s)`,
        `envoyées : ${sent}`,
        `échecs : ${failed}`,
      ];
      if ((data.abandoned || []).length) parts.push(`paniers relancés : ${data.abandoned.length}`);
      if ((data.accessReminders || []).length) {
        parts.push(`rappels d'accès : ${data.accessReminders.length}`);
      }
      setOrdersFeedback({
        type: failed > 0 ? 'error' : 'success',
        message: parts.join(' · '),
      });
    } catch (error) {
      setOrdersFeedback({
        type: 'error',
        message: error.message || 'Impossible de lancer les relances.',
      });
    } finally {
      setRefreshingOrders(false);
      void loadOrders({ silent: true });
    }
  };

  const applyFilters = () => {
    void loadOrders({ filters: { search: orderSearch, paymentStatus: orderPaymentFilter, deliveryStatus: orderDeliveryFilter, from: orderFrom, to: orderTo } });
  };

  const exportCsv = () => {
    const params = new URLSearchParams();
    if (orderSearch) params.set('search', orderSearch);
    if (orderPaymentFilter) params.set('paymentStatus', orderPaymentFilter);
    if (orderDeliveryFilter) params.set('deliveryStatus', orderDeliveryFilter);
    if (orderFrom) params.set('from', orderFrom);
    if (orderTo) params.set('to', orderTo);
    params.set('format', 'csv');
    window.open(`/api/admin/shop/orders?${params.toString()}`, '_blank');
  };

  const saveNote = async (order) => {
    const note = noteDrafts[order.sessionId] ?? order.adminNote ?? '';
    setBusyOrder(order.sessionId);
    try {
      const res = await adminFetch('/api/admin/shop/orders', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId: order.sessionId, adminNote: note }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || 'Erreur');
      setOrders((prev) => prev.map((o) => (o.sessionId === order.sessionId ? { ...o, adminNote: note } : o)));
    } catch (error) {
      setOrdersFeedback({ type: 'error', message: error.message });
    } finally {
      setBusyOrder('');
    }
  };

  const markManual = async (order) => {
    setBusyOrder(order.sessionId);
    try {
      const res = await adminFetch('/api/admin/shop/orders', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId: order.sessionId, manualDelivery: true }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || 'Erreur');
      setOrders((prev) => prev.map((o) => (o.sessionId === order.sessionId ? { ...o, ...data.order } : o)));
    } catch (error) {
      setOrdersFeedback({ type: 'error', message: error.message });
    } finally {
      setBusyOrder('');
    }
  };

  const toggleAccess = async (order) => {
    if (!order?.sessionId) return;
    const revoke = !order.accessRevoked;
    setAccessBusy(order.sessionId);
    setOrdersFeedback(null);

    try {
      const res = await adminFetch('/api/admin/shop/access', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId: order.sessionId, revoke }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || data.error || "Impossible de mettre à jour l'accès.");
      }
      setOrdersFeedback({
        type: 'success',
        message: revoke
          ? "Accès révoqué : le lien déjà envoyé ne fonctionne plus."
          : "Accès rétabli : le lien envoyé fonctionne à nouveau.",
      });
    } catch (error) {
      setOrdersFeedback({
        type: 'error',
        message: error.message || "Impossible de mettre à jour l'accès.",
      });
    } finally {
      setAccessBusy('');
      void loadOrders({ silent: true });
    }
  };

  const formatOrderDate = (value) => {
    if (!value) return '—';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '—';
    return date.toLocaleString('fr-FR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const orderStatusLabel = (order) => {
    if (order.paymentStatus !== 'approved') {
      return order.paymentStatus === 'pending' ? 'Paiement en attente' : 'Paiement non confirmé';
    }
    if (order.accessRevoked) return 'Accès révoqué';
    if (order.deliveryStatus === 'sent') return 'E-mail envoyé';
    if (order.deliveryStatus === 'failed') return 'E-mail échoué';
    return 'À envoyer';
  };

  const orderStatusColor = (order) => {
    if (order.paymentStatus !== 'approved') return 'var(--pf-text-soft)';
    if (order.accessRevoked) return 'var(--pf-status-bad)';
    if (order.deliveryStatus === 'sent') return 'var(--pf-status-good)';
    if (order.deliveryStatus === 'failed') return 'var(--pf-status-bad)';
    return 'var(--pf-red)';
  };

  const undeliveredCount = orders.filter(
    (order) => order.paymentStatus === 'approved' && order.deliveryStatus !== 'sent'
  ).length;

  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  const approvedOrders = orders.filter((o) => o.paymentStatus === 'approved');
  const monthOrders = approvedOrders.filter((o) => {
    const t = Date.parse(o.createdAt || '');
    return Number.isFinite(t) && t >= monthStart;
  });
  const monthRevenue = monthOrders.reduce((sum, o) => sum + (Number(o.amount) || 0), 0);
  const avgCart = monthOrders.length ? Math.round(monthRevenue / monthOrders.length) : 0;
  const conversion = totalVisits ? ((approvedOrders.length / totalVisits) * 100).toFixed(2) : '0.00';

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
        <div>
          <h1 className="text-3xl font-black uppercase tracking-tighter [font-family:var(--pf-font-display)] text-[var(--pf-text)]">
            Gestion - Boutique
          </h1>
          <p className="mt-1 font-light [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
            Formations en vente, prix et pages de présentation
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {dirty && (
            <span className="text-[10px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)] text-[var(--pf-red)]">
              Modifications non enregistrées
            </span>
          )}
          <button
            type="button"
            onClick={saveAll}
            disabled={saving || !dirty}
            className="rounded-[28px] border border-[var(--pf-line)] px-6 py-4 text-[10px] font-bold uppercase tracking-widest transition-all [font-family:var(--pf-font-body)] text-[var(--pf-text)] disabled:opacity-40"
          >
            {saving ? 'Enregistrement…' : 'Sauvegarder'}
          </button>
          <button
            type="button"
            onClick={() => openModal()}
            className="flex items-center space-x-3 rounded-[28px] bg-[var(--pf-red)] px-8 py-4 text-xs font-black uppercase tracking-widest text-[var(--pf-on-red)] shadow-xl shadow-[var(--pf-red)]/20 transition-all hover:bg-[var(--pf-coral)] hover:text-[var(--pf-ink)]"
          >
            <PlusIcon className="h-5 w-5" />
            <span>Nouvelle formation</span>
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          ['products', 'Formations'],
          ['orders', 'Commandes'],
          ['coupons', 'Codes promo'],
          ['audit', 'Journal'],
        ].map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setShopTab(key)}
            className={`rounded-full px-4 py-2 text-[10px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)] ${shopTab === key ? 'bg-[var(--pf-red)] text-[var(--pf-on-red)]' : 'border border-[var(--pf-line)] text-[var(--pf-text)]'}`}
          >
            {label}
          </button>
        ))}
      </div>

      {feedback && (
        <div
          className="rounded-2xl border px-5 py-4 text-xs font-bold uppercase tracking-widest [font-family:var(--pf-font-body)]"
          style={{
            borderColor: feedback.type === 'success' ? 'rgba(21, 128, 61, 0.3)' : 'rgba(185, 28, 28, 0.3)',
            color: feedback.type === 'success' ? 'var(--pf-status-good)' : 'var(--pf-status-bad)',
            background: feedback.type === 'success' ? 'rgba(21, 128, 61, 0.08)' : 'rgba(185, 28, 28, 0.08)',
          }}
          role="status"
        >
          {feedback.message}
        </div>
      )}

      <div className={`rounded-[28px] border border-[var(--pf-line)] bg-[var(--pf-panel)] p-6 ${shopTab !== 'orders' ? 'hidden' : ''}`}>
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <h2 className="text-lg font-black uppercase tracking-tighter [font-family:var(--pf-font-display)] text-[var(--pf-text)]">
              Paiements &amp; envois d’accès
            </h2>
            <p className="mt-1 text-xs leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
              Retrouvez les achats et vérifiez si l’e-mail d’accès a bien été envoyé.
              {undeliveredCount > 0 ? (
                <span className="ml-1 font-bold text-[var(--pf-red)]">
                  {undeliveredCount} accès à renvoyer.
                </span>
              ) : null}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={refreshPayments}
              disabled={refreshingOrders}
              className="rounded-[28px] border border-[var(--pf-line)] px-5 py-3 text-[10px] font-bold uppercase tracking-widest transition-all [font-family:var(--pf-font-body)] text-[var(--pf-text)] disabled:opacity-40"
            >
              {refreshingOrders ? 'Vérification…' : 'Actualiser les paiements'}
            </button>
            <button
              type="button"
              onClick={runDeliveryRetries}
              disabled={refreshingOrders}
              className="rounded-[28px] border border-[var(--pf-line)] px-5 py-3 text-[10px] font-bold uppercase tracking-widest transition-all [font-family:var(--pf-font-body)] text-[var(--pf-text)] disabled:opacity-40"
            >
              Relancer les livraisons
            </button>
          </div>
        </div>

        {ordersError && (
          <p className="mt-4 text-xs font-bold [font-family:var(--pf-font-body)] text-[var(--pf-status-bad)]" role="status">
            {ordersError}
          </p>
        )}

        {ordersFeedback && (
          <p
            className="mt-4 text-xs font-bold [font-family:var(--pf-font-body)]"
            style={{ color: ordersFeedback.type === 'success' ? 'var(--pf-status-good)' : 'var(--pf-status-bad)' }}
            role="status"
          >
            {ordersFeedback.message}
          </p>
        )}

        <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-4">
          <div className="rounded-2xl border border-[var(--pf-line)] bg-[var(--pf-ink)] p-4">
            <p className="text-[10px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">CA du mois</p>
            <p className="mt-1 text-lg font-black text-[var(--pf-text)] [font-family:var(--pf-font-display)]">{monthRevenue} XOF</p>
          </div>
          <div className="rounded-2xl border border-[var(--pf-line)] bg-[var(--pf-ink)] p-4">
            <p className="text-[10px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">Ventes du mois</p>
            <p className="mt-1 text-lg font-black text-[var(--pf-text)] [font-family:var(--pf-font-display)]">{monthOrders.length}</p>
          </div>
          <div className="rounded-2xl border border-[var(--pf-line)] bg-[var(--pf-ink)] p-4">
            <p className="text-[10px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">Panier moyen</p>
            <p className="mt-1 text-lg font-black text-[var(--pf-text)] [font-family:var(--pf-font-display)]">{avgCart} XOF</p>
          </div>
          <div className="rounded-2xl border border-[var(--pf-line)] bg-[var(--pf-ink)] p-4">
            <p className="text-[10px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">Conversion</p>
            <p className="mt-1 text-lg font-black text-[var(--pf-text)] [font-family:var(--pf-font-display)]">{conversion}%</p>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-6">
          <input
            type="text"
            value={orderSearch}
            onChange={(e) => setOrderSearch(e.target.value)}
            placeholder="Recherche (e-mail, nom, référence…)"
            className="md:col-span-2 rounded-lg border border-[var(--pf-line)] bg-[var(--pf-ink)] px-3 py-2 text-xs text-[var(--pf-text)] [font-family:var(--pf-font-body)]"
          />
          <select value={orderPaymentFilter} onChange={(e) => setOrderPaymentFilter(e.target.value)} className="rounded-lg border border-[var(--pf-line)] bg-[var(--pf-ink)] px-3 py-2 text-xs text-[var(--pf-text)] [font-family:var(--pf-font-body)]">
            <option value="">Paiement : tous</option>
            <option value="approved">Approuvé</option>
            <option value="pending">En attente</option>
            <option value="declined">Refusé</option>
            <option value="cancelled">Annulé</option>
          </select>
          <select value={orderDeliveryFilter} onChange={(e) => setOrderDeliveryFilter(e.target.value)} className="rounded-lg border border-[var(--pf-line)] bg-[var(--pf-ink)] px-3 py-2 text-xs text-[var(--pf-text)] [font-family:var(--pf-font-body)]">
            <option value="">Livraison : toutes</option>
            <option value="sent">Envoyé</option>
            <option value="failed">Échec</option>
            <option value="pending">En attente</option>
          </select>
          <input type="date" value={orderFrom} onChange={(e) => setOrderFrom(e.target.value)} className="rounded-lg border border-[var(--pf-line)] bg-[var(--pf-ink)] px-3 py-2 text-xs text-[var(--pf-text)] [font-family:var(--pf-font-body)]" />
          <input type="date" value={orderTo} onChange={(e) => setOrderTo(e.target.value)} className="rounded-lg border border-[var(--pf-line)] bg-[var(--pf-ink)] px-3 py-2 text-xs text-[var(--pf-text)] [font-family:var(--pf-font-body)]" />
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" onClick={applyFilters} className="rounded-full border border-[var(--pf-line)] px-4 py-2 text-[10px] font-bold uppercase tracking-widest text-[var(--pf-text)] [font-family:var(--pf-font-body)]">Filtrer</button>
          <button type="button" onClick={exportCsv} className="rounded-full border border-[var(--pf-line)] px-4 py-2 text-[10px] font-bold uppercase tracking-widest text-[var(--pf-text)] [font-family:var(--pf-font-body)]">Exporter CSV</button>
        </div>

        {ordersLoading ? (
          <p className="py-8 text-center text-[10px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
            Chargement des commandes…
          </p>
        ) : orders.length === 0 ? (
          <p className="mt-5 rounded-2xl border border-[var(--pf-line)] px-5 py-6 text-center text-xs [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
            Aucune commande enregistrée pour le moment. Les nouveaux paiements apparaîtront ici
            automatiquement. Pour un ancien paiement, utilisez le renvoi par ID ci-dessous.
          </p>
        ) : (
          <div className="mt-5 space-y-3">
            {orders.map((order) => (
              <div
                key={order.sessionId}
                className="flex flex-col gap-4 rounded-2xl border border-[var(--pf-line)] bg-[var(--pf-ink)] p-4 md:flex-row md:items-center md:justify-between"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold [font-family:var(--pf-font-body)] text-[var(--pf-text)]">
                    {order.productTitle || 'Formation'}
                  </p>
                  <p className="mt-1 truncate text-xs [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                    {order.buyerName ? `${order.buyerName} · ` : ''}
                    {order.buyerEmail || 'E-mail inconnu'}
                  </p>
                  <p className="mt-1 text-[10px] uppercase tracking-widest [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                    {formatOrderDate(order.createdAt)} · {formatPrice(order.amount || 0, order.currency, 'fr')}
                    {' · '}
                    <span className="normal-case tracking-normal">{order.sessionId}</span>
                  </p>
                  {order.deliveryStatus === 'failed' && order.deliveryError ? (
                    <p className="mt-1 line-clamp-2 text-[10px] [font-family:var(--pf-font-body)] text-[var(--pf-status-bad)]" title={order.deliveryError}>
                      {order.deliveryError}
                    </p>
                  ) : null}
                  {order.adminNote ? (
                    <p className="mt-1 line-clamp-2 text-[10px] [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]" title={order.adminNote}>
                      Note : {order.adminNote}
                    </p>
                  ) : null}
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={noteDrafts[order.sessionId] ?? order.adminNote ?? ''}
                      onChange={(e) => setNoteDrafts((prev) => ({ ...prev, [order.sessionId]: e.target.value }))}
                      placeholder="Note interne…"
                      className="min-w-[160px] flex-1 rounded-lg border border-[var(--pf-line)] bg-[var(--pf-ink)] px-2 py-1 text-[10px] text-[var(--pf-text)] [font-family:var(--pf-font-body)]"
                    />
                    <button type="button" onClick={() => saveNote(order)} disabled={busyOrder === order.sessionId} className="rounded-full border border-[var(--pf-line)] px-3 py-1 text-[9px] font-bold uppercase tracking-widest text-[var(--pf-text)] [font-family:var(--pf-font-body)]">Note</button>
                    {order.paymentStatus === 'approved' && !order.manualDelivery ? (
                      <button type="button" onClick={() => markManual(order)} disabled={busyOrder === order.sessionId} className="rounded-full border border-[var(--pf-line)] px-3 py-1 text-[9px] font-bold uppercase tracking-widest text-[var(--pf-text)] [font-family:var(--pf-font-body)]">Livré manuellement</button>
                    ) : null}
                    {order.manualDelivery ? (
                      <span className="text-[9px] font-bold uppercase tracking-widest text-[var(--pf-status-good)] [font-family:var(--pf-font-body)]">Livré manuellement</span>
                    ) : null}
                  </div>
                </div>

                <div className="flex flex-none flex-wrap items-center gap-3">
                  <span
                    className="text-[10px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)]"
                    style={{ color: orderStatusColor(order) }}
                  >
                    {orderStatusLabel(order)}
                  </span>
                  <button
                    type="button"
                    onClick={() => resendOrder(order)}
                    disabled={busyOrder === order.sessionId || order.paymentStatus !== 'approved'}
                    className="rounded-full border border-[var(--pf-line)] px-4 py-2 text-[10px] font-bold uppercase tracking-widest transition-opacity hover:opacity-70 disabled:opacity-40 [font-family:var(--pf-font-body)] text-[var(--pf-text)]"
                  >
                    {busyOrder === order.sessionId ? 'Envoi…' : 'Renvoyer'}
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleAccess(order)}
                    disabled={accessBusy === order.sessionId || order.paymentStatus !== 'approved'}
                    className="rounded-full border px-4 py-2 text-[10px] font-bold uppercase tracking-widest transition-opacity hover:opacity-70 disabled:opacity-40 [font-family:var(--pf-font-body)]"
                    style={{
                      borderColor: order.accessRevoked ? 'var(--pf-status-bad)' : 'var(--pf-line)',
                      color: order.accessRevoked ? 'var(--pf-status-bad)' : 'var(--pf-text)',
                    }}
                  >
                    {accessBusy === order.sessionId
                      ? '…'
                      : order.accessRevoked
                        ? 'Rétablir'
                        : 'Révoquer'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className={`rounded-[28px] border border-[var(--pf-line)] bg-[var(--pf-panel)] p-6 ${shopTab !== 'orders' ? 'hidden' : ''}`}>
        <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
          <div>
            <h2 className="text-lg font-black uppercase tracking-tighter [font-family:var(--pf-font-display)] text-[var(--pf-text)]">
              Renvoyer un accès
            </h2>
            <p className="mt-1 text-xs leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
              Si un acheteur a payé mais n’a pas reçu l’e-mail, collez l’ID de session SebPay
              (<code>checkout_session_id</code>) pour renvoyer l’accès manuellement.
            </p>
          </div>
        </div>

        <form onSubmit={resendAccessEmail} className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-[1fr_1fr_auto]">
          <label className="block">
            <span className="text-[10px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
              ID de session SebPay *
            </span>
            <input
              type="text"
              value={resendSessionId}
              onChange={(event) => setResendSessionId(event.target.value)}
              placeholder="Ex : 26120714090582551490"
              className="mt-2 w-full rounded-lg border border-[var(--pf-line)] bg-[var(--pf-ink)] px-4 py-3 text-sm text-[var(--pf-text)] outline-none [font-family:var(--pf-font-body)] focus:border-[var(--pf-red)]"
            />
          </label>
          <label className="block">
            <span className="text-[10px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
              E-mail de remplacement (facultatif)
            </span>
            <input
              type="email"
              value={resendEmail}
              onChange={(event) => setResendEmail(event.target.value)}
              placeholder="Laisser vide pour utiliser l’e-mail de l’acheteur"
              className="mt-2 w-full rounded-lg border border-[var(--pf-line)] bg-[var(--pf-ink)] px-4 py-3 text-sm text-[var(--pf-text)] outline-none [font-family:var(--pf-font-body)] focus:border-[var(--pf-red)]"
            />
          </label>
          <div className="flex items-end">
            <button
              type="submit"
              disabled={resending}
              className="w-full rounded-lg bg-[var(--pf-red)] px-6 py-3 text-[10px] font-black uppercase tracking-widest text-[var(--pf-on-red)] transition-opacity disabled:opacity-50 [font-family:var(--pf-font-body)] md:w-auto"
            >
              {resending ? 'Envoi…' : 'Renvoyer l’accès'}
            </button>
          </div>
        </form>

        {resendFeedback && (
          <p
            className="mt-4 text-xs font-bold [font-family:var(--pf-font-body)]"
            style={{ color: resendFeedback.type === 'success' ? 'var(--pf-status-good)' : 'var(--pf-status-bad)' }}
            role="status"
          >
            {resendFeedback.message}
          </p>
        )}
      </div>

      <div className={shopTab !== 'products' ? 'hidden' : ''}>
        {loading ? (
        <div className="py-16 text-center text-xs font-bold uppercase tracking-widest [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
          Chargement…
        </div>
      ) : sortedProducts.length === 0 ? (
        <div className="rounded-[28px] border border-[var(--pf-line)] bg-[var(--pf-panel)] py-16 text-center">
          <p className="text-xs font-bold uppercase tracking-widest [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
            Aucune formation pour le moment.
          </p>
          <p className="mt-2 text-sm [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
            Cliquez sur « Nouvelle formation » pour créer votre première offre.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
          {sortedProducts.map((product) => (
            <div
              key={product.id}
              className="flex gap-5 rounded-[28px] border border-[var(--pf-line)] bg-[var(--pf-panel)] p-5"
            >
              <div className="h-24 w-24 flex-none overflow-hidden rounded-2xl border border-[var(--pf-line)] bg-[var(--pf-ink)]">
                {product.image ? (
                  <img src={product.image} alt="" className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-[10px] font-bold uppercase tracking-widest text-[var(--pf-text-soft)]">
                    Visuel
                  </div>
                )}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="truncate font-black [font-family:var(--pf-font-body)] text-[var(--pf-text)]">
                      {product.title}
                    </h2>
                    <p className="mt-1 line-clamp-1 text-xs [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                      {product.subtitle || product.description || '—'}
                    </p>
                  </div>

                  <span
                    className="flex-none rounded-full px-3 py-1 text-[9px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)]"
                    style={{
                      background: product.status === 'published' ? 'rgba(21, 128, 61, 0.1)' : 'var(--pf-line)',
                      color: product.status === 'published' ? 'var(--pf-status-good)' : 'var(--pf-text-soft)',
                    }}
                  >
                    {product.status === 'published' ? 'Publié' : 'Brouillon'}
                  </span>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-3 text-[10px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                  <span className="text-[var(--pf-red)]">
                    {formatPrice(product.price, product.currency, 'fr') || 'Sans prix'}
                  </span>
                  <span>Ordre {product.order}</span>
                  {product.modules ? <span>{product.modules} modules</span> : null}
                </div>

                <div className="mt-4 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => moveProduct(product, -1)}
                    className="rounded-lg border border-[var(--pf-line)] p-2 text-[var(--pf-text-soft)] hover:text-[var(--pf-red)]"
                    aria-label="Monter"
                  >
                    <ChevronUpIcon className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveProduct(product, 1)}
                    className="rounded-lg border border-[var(--pf-line)] p-2 text-[var(--pf-text-soft)] hover:text-[var(--pf-red)]"
                    aria-label="Descendre"
                  >
                    <ChevronDownIcon className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => openModal(product)}
                    className="ml-auto rounded-lg border border-[var(--pf-line)] p-2 text-[var(--pf-text-soft)] hover:text-[var(--pf-red)]"
                    aria-label="Modifier"
                  >
                    <PencilIcon className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(product)}
                    className="rounded-lg border border-[var(--pf-line)] p-2 text-[var(--pf-text-soft)] hover:text-[var(--pf-red)]"
                    aria-label="Supprimer"
                  >
                    <TrashIcon className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
      </div>

      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 md:p-6">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={closeModal}
              className="pf-overlay"
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-[28px] border border-[var(--pf-line)] bg-[var(--pf-panel)] p-8 md:p-10"
            >
              <h2 className="mb-8 text-2xl font-black uppercase tracking-tighter [font-family:var(--pf-font-display)] text-[var(--pf-text)]">
                {editingId ? 'Modifier' : 'Ajouter'} une formation
              </h2>

              <form onSubmit={handleSubmit}>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {FIELDS.map((field) => (
                    <div key={field.key} className={field.full ? 'md:col-span-2' : ''}>
                      <label
                        htmlFor={`shop-${field.key}`}
                        className="ml-1 block text-[10px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]"
                      >
                        {field.label}{field.required ? ' *' : ''}
                      </label>

                      {field.type === 'textarea' ? (
                        <textarea
                          id={`shop-${field.key}`}
                          rows={field.rows || 4}
                          value={formData[field.key] ?? ''}
                          onChange={(event) => setFormData({ ...formData, [field.key]: event.target.value })}
                          placeholder={field.placeholder}
                          className="mt-2 w-full rounded-lg border border-[var(--pf-line)] bg-[var(--pf-ink)] px-4 py-3 text-sm text-[var(--pf-text)] outline-none [font-family:var(--pf-font-body)] focus:border-[var(--pf-red)]"
                        />
                      ) : field.type === 'select' ? (
                        <select
                          id={`shop-${field.key}`}
                          value={formData[field.key] ?? ''}
                          onChange={(event) => setFormData({ ...formData, [field.key]: event.target.value })}
                          className="mt-2 w-full rounded-lg border border-[var(--pf-line)] bg-[var(--pf-ink)] px-4 py-3 text-sm text-[var(--pf-text)] outline-none [font-family:var(--pf-font-body)] focus:border-[var(--pf-red)]"
                        >
                          {field.options.map(([value, label]) => (
                            <option key={value} value={value}>{label}</option>
                          ))}
                        </select>
                      ) : field.type === 'checkbox' ? (
                        <label className="mt-3 flex items-center gap-3 text-sm [font-family:var(--pf-font-body)] text-[var(--pf-text)]">
                          <input
                            id={`shop-${field.key}`}
                            type="checkbox"
                            checked={Boolean(formData[field.key])}
                            onChange={(event) => setFormData({ ...formData, [field.key]: event.target.checked })}
                            className="h-4 w-4 rounded border-[var(--pf-line)] text-[var(--pf-red)] focus:ring-[var(--pf-red)]"
                          />
                          Afficher en avant sur la boutique
                        </label>
                      ) : (
                        <input
                          id={`shop-${field.key}`}
                          type={field.type}
                          value={formData[field.key] ?? ''}
                          onChange={(event) => setFormData({ ...formData, [field.key]: event.target.value })}
                          placeholder={field.placeholder}
                          className="mt-2 w-full rounded-lg border border-[var(--pf-line)] bg-[var(--pf-ink)] px-4 py-3 text-sm text-[var(--pf-text)] outline-none [font-family:var(--pf-font-body)] focus:border-[var(--pf-red)]"
                        />
                      )}

                      {field.key === 'image' && formData.image && (
                        <img
                          src={formData.image}
                          alt=""
                          className="mt-3 h-32 w-full rounded-lg border border-[var(--pf-line)] object-cover"
                        />
                      )}

                      {field.key === 'price' && minimumPrice > 0 && (
                        <p className="mt-2 text-[10px] uppercase tracking-widest [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                          Minimum {formatPrice(minimumPrice, formData.currency, 'fr')} pour un
                          paiement Mobile Money.
                        </p>
                      )}
                    </div>
                  ))}
                </div>

                <div className="mt-8 flex gap-4">
                  <button
                    type="button"
                    onClick={closeModal}
                    className="flex-1 rounded-lg border border-[var(--pf-line)] py-4 text-[10px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]"
                  >
                    Annuler
                  </button>
                  <button
                    type="submit"
                    className="flex-1 rounded-lg bg-[var(--pf-red)] py-4 text-[10px] font-black uppercase tracking-widest text-[var(--pf-on-red)] shadow-xl shadow-[var(--pf-red)]/20 [font-family:var(--pf-font-body)]"
                  >
                    Valider
                  </button>
                </div>
              </form>

              <p className="mt-4 text-center text-[10px] uppercase tracking-widest [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                Pensez à cliquer sur « Sauvegarder » pour publier les changements.
              </p>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      <div className={`rounded-[28px] border border-[var(--pf-line)] bg-[var(--pf-panel)] p-6 ${shopTab !== 'coupons' ? 'hidden' : ''}`}>
        <h2 className="text-lg font-black uppercase tracking-tighter [font-family:var(--pf-font-display)] text-[var(--pf-text)]">
          Codes promo
        </h2>
        {couponFeedback && (
          <p className="mt-3 text-xs [font-family:var(--pf-font-body)]" style={{ color: couponFeedback.type === 'success' ? 'var(--pf-status-good)' : 'var(--pf-status-bad)' }}>
            {couponFeedback.message}
          </p>
        )}
        <form onSubmit={createCoupon} className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-6">
          <input value={couponForm.code} onChange={(e) => setCouponForm((p) => ({ ...p, code: e.target.value }))} placeholder="CODE" className="rounded-lg border border-[var(--pf-line)] bg-[var(--pf-ink)] px-3 py-2 text-xs text-[var(--pf-text)] [font-family:var(--pf-font-body)]" />
          <select value={couponForm.type} onChange={(e) => setCouponForm((p) => ({ ...p, type: e.target.value }))} className="rounded-lg border border-[var(--pf-line)] bg-[var(--pf-ink)] px-3 py-2 text-xs text-[var(--pf-text)] [font-family:var(--pf-font-body)]">
            <option value="percent">Pourcentage</option>
            <option value="fixed">Montant fixe</option>
          </select>
          <input type="number" value={couponForm.value} onChange={(e) => setCouponForm((p) => ({ ...p, value: e.target.value }))} placeholder="Valeur" className="rounded-lg border border-[var(--pf-line)] bg-[var(--pf-ink)] px-3 py-2 text-xs text-[var(--pf-text)] [font-family:var(--pf-font-body)]" />
          <input type="number" value={couponForm.maxUses} onChange={(e) => setCouponForm((p) => ({ ...p, maxUses: e.target.value }))} placeholder="Max utilisations (0=∞)" className="rounded-lg border border-[var(--pf-line)] bg-[var(--pf-ink)] px-3 py-2 text-xs text-[var(--pf-text)] [font-family:var(--pf-font-body)]" />
          <input type="date" value={couponForm.expiresAt} onChange={(e) => setCouponForm((p) => ({ ...p, expiresAt: e.target.value }))} className="rounded-lg border border-[var(--pf-line)] bg-[var(--pf-ink)] px-3 py-2 text-xs text-[var(--pf-text)] [font-family:var(--pf-font-body)]" />
          <button type="submit" className="rounded-full bg-[var(--pf-red)] px-4 py-2 text-[10px] font-bold uppercase tracking-widest text-[var(--pf-on-red)] [font-family:var(--pf-font-body)]">Créer</button>
        </form>
        {couponsLoading ? (
          <p className="mt-4 text-xs text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)]">Chargement…</p>
        ) : coupons.length === 0 ? (
          <p className="mt-4 text-xs text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)]">Aucun code promo.</p>
        ) : (
          <div className="mt-4 space-y-2">
            {coupons.map((c) => (
              <div key={c.code} className="flex items-center justify-between rounded-xl border border-[var(--pf-line)] px-4 py-2 text-xs [font-family:var(--pf-font-body)] text-[var(--pf-text)]">
                <span>{c.code} — {c.type === 'percent' ? `${c.value}%` : `${c.value} XOF`} — {c.usedCount}/{c.maxUses || '∞'} utilisations{c.expiresAt ? ` — expire ${c.expiresAt}` : ''}</span>
                <button type="button" onClick={() => deleteCoupon(c.code)} className="text-[var(--pf-status-bad)]">Supprimer</button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className={`rounded-[28px] border border-[var(--pf-line)] bg-[var(--pf-panel)] p-6 ${shopTab !== 'audit' ? 'hidden' : ''}`}>
        <h2 className="text-lg font-black uppercase tracking-tighter [font-family:var(--pf-font-display)] text-[var(--pf-text)]">
          Journal d'actions admin
        </h2>
        {auditLoading ? (
          <p className="mt-4 text-xs text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)]">Chargement…</p>
        ) : auditEntries.length === 0 ? (
          <p className="mt-4 text-xs text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)]">Aucune action enregistrée.</p>
        ) : (
          <div className="mt-4 max-h-80 overflow-auto space-y-2">
            {auditEntries.map((e, i) => (
              <div key={i} className="rounded-xl border border-[var(--pf-line)] px-4 py-2 text-[10px] [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                <span className="font-bold text-[var(--pf-text)]">{e.actor}</span> · {e.action} · {e.target} · {new Date(e.at).toLocaleString('fr-FR')}
                {e.details ? <span className="ml-2">({e.details})</span> : null}
              </div>
            ))}
          </div>
        )}
      </div>

    </div>
  );
};

export default ShopManager;
