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
import ImageUploadField from './ImageUploadField';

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
  publishAt: '',
  order: 0,
  featured: false,
};

const EMPTY_BUNDLE = {
  title: '',
  slug: '',
  subtitle: '',
  description: '',
  image: '',
  productIds: [],
  discountPercent: 10,
  price: '',
  currency: 'XOF',
  status: 'draft',
  featured: false,
  order: 0,
};

/** Build a unique id outside of the render phase (React purity rule). */
const createProductId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const createBundleId = () => `bundle-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

const SHOP_TABS = ['products', 'bundles', 'waitlist', 'reviews', 'orders', 'coupons', 'audit'];
const initialShopTab = () => {
  try {
    const tab = new URLSearchParams(window.location.search).get('tab');
    return SHOP_TABS.includes(tab) ? tab : 'products';
  } catch {
    return 'products';
  }
};

const formatFaqText = (faq) =>
  (Array.isArray(faq) ? faq : [])
    .map((item) => `${item.question || ''} | ${item.answer || ''}`.trim())
    .filter((line) => line !== '|')
    .join('\n');

const parseFaqText = (text) =>
  String(text || '')
    .split('\n')
    .map((line) => {
      const index = line.indexOf('|');
      if (index < 0) return null;
      const question = line.slice(0, index).trim();
      const answer = line.slice(index + 1).trim();
      return question && answer ? { question, answer } : null;
    })
    .filter(Boolean)
    .slice(0, 20);

const REVIEW_STATUS_LABELS = {
  pending: 'En attente',
  approved: 'Publié',
  rejected: 'Rejeté',
};

const FIELDS = [  { key: 'title', label: 'Titre', type: 'text', required: true, full: true, placeholder: 'Ex : Lancer et vendre sa première formation en ligne' },
  { key: 'slug', label: 'Slug (URL)', type: 'text', placeholder: 'Généré depuis le titre si vide' },
  { key: 'subtitle', label: 'Accroche', type: 'text', full: true, placeholder: 'Une phrase qui résume la promesse de la formation' },
  { key: 'description', label: 'Description', type: 'textarea', rows: 5, full: true, placeholder: 'Décrivez la formation, le public visé et les résultats attendus…' },
  { key: 'image', label: 'Image de couverture (URL ou fichier)', type: 'text', full: true, placeholder: 'https://… ou /images/…' },
  { key: 'price', label: 'Prix', type: 'number', placeholder: 'Ex : 25000' },
  { key: 'oldPrice', label: 'Ancien prix (barré)', type: 'number', placeholder: 'Facultatif' },
  { key: 'currency', label: 'Devise', type: 'select', options: [['XOF', 'FCFA (XOF)'], ['XAF', 'FCFA (XAF)'], ['EUR', 'Euro']] },
  { key: 'level', label: 'Niveau', type: 'select', options: [['beginner', 'Débutant'], ['intermediate', 'Intermédiaire'], ['advanced', 'Avancé'], ['all', 'Tous niveaux']] },
  { key: 'duration', label: 'Durée', type: 'text', placeholder: 'Ex : 6 semaines' },
  { key: 'modules', label: 'Nombre de modules', type: 'number', placeholder: 'Ex : 8' },
  { key: 'format', label: 'Format', type: 'text', placeholder: 'Ex : Vidéo + PDF + groupe privé' },
  { key: 'highlights', label: 'Programme (une ligne = un point)', type: 'textarea', rows: 4, full: true, placeholder: 'Module 1 : …\nModule 2 : …' },
  { key: 'faqText', label: 'FAQ (une ligne = Question | Réponse)', type: 'textarea', rows: 6, full: true, placeholder: 'Comment accéder à la formation ? | Après paiement, vous recevez un e-mail avec votre lien personnel.\nPuis-je payer en plusieurs fois ? | Non, le paiement est unique.' },
  { key: 'paymentLink', label: 'Lien de paiement de secours (facultatif)', type: 'text', full: true, placeholder: 'Utilisé si SebPay est indisponible' },
  { key: 'accessLink', label: 'Lien d’accès à la formation (privé)', type: 'text', full: true, placeholder: 'Google Drive, Notion, espace membre… jamais affiché publiquement' },
  { key: 'status', label: 'Statut', type: 'select', options: [['published', 'Publié'], ['coming_soon', 'Bientôt disponible (pré-vente)'], ['scheduled', 'Programmé (publication auto)'], ['draft', 'Brouillon']] },
  { key: 'publishAt', label: 'Date/heure de publication (si programmé)', type: 'datetime-local', placeholder: '' },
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
  const [bundles, setBundles] = useState([]);
  const [bundlesLoading, setBundlesLoading] = useState(true);
  const [bundleSaving, setBundleSaving] = useState(false);
  const [bundleFeedback, setBundleFeedback] = useState(null);
  const [isBundleModalOpen, setIsBundleModalOpen] = useState(false);
  const [editingBundleId, setEditingBundleId] = useState(null);
  const [bundleForm, setBundleForm] = useState({ ...EMPTY_BUNDLE });
  const [waitlistEntries, setWaitlistEntries] = useState([]);
  const [waitlistLoading, setWaitlistLoading] = useState(true);
  const [waitlistFeedback, setWaitlistFeedback] = useState(null);
  const [waitlistBusy, setWaitlistBusy] = useState('');
  const [reviews, setReviews] = useState([]);
  const [reviewsLoading, setReviewsLoading] = useState(true);
  const [reviewFilter, setReviewFilter] = useState('pending');
  const [reviewFeedback, setReviewFeedback] = useState(null);
  const [reviewBusy, setReviewBusy] = useState('');
  const [auditEntries, setAuditEntries] = useState([]);
  const [auditLoading, setAuditLoading] = useState(false);
  const [noteDrafts, setNoteDrafts] = useState({});
  const [shopTab, setShopTab] = useState(initialShopTab);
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

  const loadBundles = useCallback(async () => {
    setBundlesLoading(true);
    try {
      const res = await adminFetch('/api/admin/shop/bundles');
      const data = await res.json().catch(() => ({}));
      if (res.ok) setBundles(Array.isArray(data.bundles) ? data.bundles : []);
    } catch {
      // ignore
    } finally {
      setBundlesLoading(false);
    }
  }, []);

  const loadWaitlist = useCallback(async () => {
    setWaitlistLoading(true);
    try {
      const res = await adminFetch('/api/admin/shop/waitlist');
      const data = await res.json().catch(() => ({}));
      if (res.ok) setWaitlistEntries(Array.isArray(data.entries) ? data.entries : []);
    } catch {
      // ignore
    } finally {
      setWaitlistLoading(false);
    }
  }, []);

  const loadReviews = useCallback(async () => {
    setReviewsLoading(true);
    try {
      const res = await adminFetch('/api/admin/shop/reviews');
      const data = await res.json().catch(() => ({}));
      if (res.ok) setReviews(Array.isArray(data.reviews) ? data.reviews : []);
    } catch {
      // ignore
    } finally {
      setReviewsLoading(false);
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

  const openBundleModal = (bundle = null) => {
    setBundleFeedback(null);
    if (bundle) {
      setEditingBundleId(bundle.id);
      setBundleForm({
        ...EMPTY_BUNDLE,
        ...bundle,
        faqText: formatFaqText(bundle.faq),
        productIds: Array.isArray(bundle.productIds) ? bundle.productIds : [],
        price: bundle.price ?? '',
        discountPercent: bundle.discountPercent ?? 10,
      });
    } else {
      setEditingBundleId(null);
      setBundleForm({ ...EMPTY_BUNDLE, faqText: '', order: bundles.length });
    }
    setIsBundleModalOpen(true);
  };

  const closeBundleModal = () => {
    setIsBundleModalOpen(false);
    setEditingBundleId(null);
    setBundleForm({ ...EMPTY_BUNDLE });
  };

  const saveBundle = async (event) => {
    event.preventDefault();
    setBundleFeedback(null);

    if (!String(bundleForm.title || '').trim()) {
      setBundleFeedback({ type: 'error', message: 'Le titre du pack est obligatoire.' });
      return;
    }
    if (!Array.isArray(bundleForm.productIds) || bundleForm.productIds.length < 2) {
      setBundleFeedback({ type: 'error', message: 'Sélectionnez au moins deux formations.' });
      return;
    }

    const { faqText, ...bundleFields } = bundleForm;
    const payload = {
      ...bundleFields,
      id: editingBundleId || createBundleId(),
      title: String(bundleForm.title).trim(),
      slug: slugify(bundleForm.slug || bundleForm.title),
      price: bundleForm.price === '' ? null : Number(bundleForm.price),
      discountPercent: Number(bundleForm.discountPercent) || 0,
      faq: parseFaqText(faqText),
      order: bundleForm.order === '' ? 0 : Number(bundleForm.order),
    };

    const next = editingBundleId
      ? bundles.map((item) => (String(item.id) === String(editingBundleId) ? payload : item))
      : [...bundles, payload];

    setBundleSaving(true);
    try {
      const res = await adminFetch('/api/admin/shop/bundles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: next }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || data.message || 'Erreur');
      setBundles(Array.isArray(data.bundles) ? data.bundles : next);
      setBundleFeedback({ type: 'success', message: 'Pack enregistré.' });
      closeBundleModal();
    } catch (error) {
      setBundleFeedback({ type: 'error', message: error.message });
    } finally {
      setBundleSaving(false);
    }
  };

  const deleteBundle = async (bundle) => {
    if (!bundle?.id) return;
    if (!window.confirm(`Supprimer le pack « ${bundle.title} » ?`)) return;
    try {
      const res = await adminFetch(`/api/admin/shop/bundles?id=${encodeURIComponent(bundle.id)}`, {
        method: 'DELETE',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Erreur');
      setBundles(Array.isArray(data.bundles) ? data.bundles : []);
      setBundleFeedback({ type: 'success', message: 'Pack supprimé.' });
    } catch (error) {
      setBundleFeedback({ type: 'error', message: error.message });
    }
  };

  const exportWaitlist = async () => {
    setWaitlistFeedback(null);
    try {
      const res = await adminFetch('/api/admin/shop/waitlist?format=csv');
      if (!res.ok) throw new Error('Export impossible.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `liste-attente-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (error) {
      setWaitlistFeedback({ type: 'error', message: error.message });
    }
  };

  const deleteWaitlistEntry = async (entry) => {
    if (!entry?.email && !entry?.productId) return;
    setWaitlistBusy(`${entry.email}-${entry.productId}`);
    setWaitlistFeedback(null);
    try {
      const params = new URLSearchParams();
      if (entry.email) params.set('email', entry.email);
      if (entry.productId) params.set('productId', entry.productId);
      const res = await adminFetch(`/api/admin/shop/waitlist?${params.toString()}`, {
        method: 'DELETE',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Erreur');
      setWaitlistEntries(Array.isArray(data.entries) ? data.entries : []);
      setWaitlistFeedback({ type: 'success', message: 'Inscription supprimée.' });
    } catch (error) {
      setWaitlistFeedback({ type: 'error', message: error.message });
    } finally {
      setWaitlistBusy('');
    }
  };

  const moderateReview = async (review, status) => {
    if (!review?.id) return;
    setReviewBusy(`${review.id}-${status}`);
    setReviewFeedback(null);
    try {
      const res = await adminFetch('/api/admin/shop/reviews', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: review.id, status }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Erreur');
      setReviews(Array.isArray(data.reviews) ? data.reviews : []);
      setReviewFeedback({
        type: 'success',
        message: status === 'approved' ? 'Avis publié.' : 'Avis rejeté.',
      });
    } catch (error) {
      setReviewFeedback({ type: 'error', message: error.message });
    } finally {
      setReviewBusy('');
    }
  };

  const deleteReview = async (review) => {
    if (!review?.id) return;
    if (!window.confirm('Supprimer définitivement cet avis ?')) return;
    setReviewBusy(`${review.id}-delete`);
    setReviewFeedback(null);
    try {
      const res = await adminFetch(`/api/admin/shop/reviews?id=${encodeURIComponent(review.id)}`, {
        method: 'DELETE',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Erreur');
      setReviews(Array.isArray(data.reviews) ? data.reviews : []);
      setReviewFeedback({ type: 'success', message: 'Avis supprimé.' });
    } catch (error) {
      setReviewFeedback({ type: 'error', message: error.message });
    } finally {
      setReviewBusy('');
    }
  };

  useEffect(() => {
    Promise.resolve().then(() => loadOrders());
    Promise.resolve().then(() => loadCoupons());
    Promise.resolve().then(() => loadAudit());
    Promise.resolve().then(() => loadBundles());
    Promise.resolve().then(() => loadWaitlist());
    Promise.resolve().then(() => loadReviews());
  }, [loadOrders, loadCoupons, loadAudit, loadBundles, loadWaitlist, loadReviews]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await adminFetch('/api/analytics/stats');
        const data = await res.json().catch(() => ({}));
        const total =
          data?.snapshot?.totalVisits ??
          parseInt(String(data?.stats?.[0]?.value || '').replace(/\s/g, ''), 10) ??
          0;
        if (active) setTotalVisits(Number(total) || 0);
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
        faqText: formatFaqText(product.faq),
        publishAt: product.publishAt ? String(product.publishAt).slice(0,16) : '',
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

    const { faqText, ...productFields } = formData;
    const nextProduct = {
      ...productFields,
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
      faq: parseFaqText(faqText),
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


  const markRefunded = async (order) => {
    if (!window.confirm('Marquer cette commande comme remboursée ? (action manuelle, aucun remboursement automatique)')) return;
    setBusyOrder(order.sessionId);
    try {
      const res = await adminFetch('/api/admin/shop/orders', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId: order.sessionId, paymentStatus: 'refunded' }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || 'Erreur');
      setOrders((prev) => prev.map((o) => (o.sessionId === order.sessionId ? { ...o, ...data.order, paymentStatus: 'refunded' } : o)));
      setOrdersFeedback({ type: 'success', message: 'Commande marquée comme remboursée.' });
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
    if (order.paymentStatus === 'refunded') return 'Remboursé';
    if (order.paymentStatus !== 'approved') {
      if (order.paymentStatus === 'pending') return 'Paiement en attente';
      if (order.paymentStatus === 'declined') return 'Paiement refusé';
      if (order.paymentStatus === 'cancelled') return 'Paiement annulé';
      return 'Paiement non confirmé';
    }
    if (order.accessRevoked) return 'Accès révoqué';
    if (order.deliveryStatus === 'sent') return 'E-mail envoyé';
    if (order.deliveryStatus === 'failed') return 'E-mail échoué';
    return 'À envoyer';
  };

  const orderStatusColor = (order) => {
    if (order.paymentStatus === 'refunded') return '#b45309';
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
  const revenueOrders = orders.filter((o) => o.paymentStatus === 'approved');
  const monthOrders = revenueOrders.filter((o) => {
    const t = Date.parse(o.createdAt || '');
    return Number.isFinite(t) && t >= monthStart;
  });
  const monthRevenue = monthOrders.reduce((sum, o) => sum + (Number(o.amount) || 0), 0);
  const avgCart = monthOrders.length ? Math.round(monthRevenue / monthOrders.length) : 0;
  const conversion = totalVisits ? ((revenueOrders.length / totalVisits) * 100).toFixed(2) : '0.00';
  const monthlyRevenue = Array.from({ length: 6 }).map((_, idx) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (5 - idx), 1);
    const start = d.getTime();
    const endM = new Date(d.getFullYear(), d.getMonth() + 1, 1).getTime();
    const label = d.toLocaleDateString('fr-FR', { month: 'short' });
    const value = revenueOrders
      .filter((o) => { const t = Date.parse(o.createdAt || ''); return Number.isFinite(t) && t >= start && t < endM; })
      .reduce((sum, o) => sum + (Number(o.amount) || 0), 0);
    return { label, value };
  });
  const topProducts = Object.values(
    revenueOrders.reduce((acc, o) => {
      const key = o.productId || o.productTitle || 'unknown';
      if (!acc[key]) acc[key] = { title: o.productTitle || o.productId || 'Produit', count: 0, revenue: 0 };
      acc[key].count += 1;
      acc[key].revenue += Number(o.amount) || 0;
      return acc;
    }, {})
  ).sort((a, b) => b.count - a.count || b.revenue - a.revenue).slice(0, 5);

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
          ['bundles', 'Packs'],
          ['waitlist', 'Liste d’attente'],
          ['reviews', 'Avis'],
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
            <p className="mt-1 text-lg font-black text-[var(--pf-text)] [font-family:var(--pf-font-display)]">{monthRevenue.toLocaleString('fr-FR')} XOF</p>
          </div>
          <div className="rounded-2xl border border-[var(--pf-line)] bg-[var(--pf-ink)] p-4">
            <p className="text-[10px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">Ventes du mois</p>
            <p className="mt-1 text-lg font-black text-[var(--pf-text)] [font-family:var(--pf-font-display)]">{monthOrders.length}</p>
          </div>
          <div className="rounded-2xl border border-[var(--pf-line)] bg-[var(--pf-ink)] p-4">
            <p className="text-[10px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">Panier moyen</p>
            <p className="mt-1 text-lg font-black text-[var(--pf-text)] [font-family:var(--pf-font-display)]">{avgCart.toLocaleString('fr-FR')} XOF</p>
          </div>
          <div className="rounded-2xl border border-[var(--pf-line)] bg-[var(--pf-ink)] p-4">
            <p className="text-[10px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">Conversion</p>
            <p className="mt-1 text-lg font-black text-[var(--pf-text)] [font-family:var(--pf-font-display)]">{conversion}%</p>
          </div>
        </div>


        <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="rounded-2xl border border-[var(--pf-line)] bg-[var(--pf-ink)] p-4">
            <p className="text-[10px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">CA (6 derniers mois)</p>
            <div className="mt-4 space-y-2">
              {monthlyRevenue.map((m) => {
                const max = Math.max(1, ...monthlyRevenue.map((x) => x.value));
                return (
                  <div key={m.label} className="flex items-center gap-3">
                    <span className="w-10 text-[10px] uppercase tracking-widest text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)]">{m.label}</span>
                    <div className="h-2 flex-1 rounded-full bg-[var(--pf-line)] overflow-hidden">
                      <div className="h-full rounded-full bg-[var(--pf-red)]" style={{ width: `${Math.round((m.value / max) * 100)}%` }} />
                    </div>
                    <span className="w-24 text-right text-[10px] text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)]">{m.value.toLocaleString('fr-FR')}</span>
                  </div>
                );
              })}
            </div>
          </div>
          <div className="rounded-2xl border border-[var(--pf-line)] bg-[var(--pf-ink)] p-4">
            <p className="text-[10px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">Produits les plus vendus</p>
            {topProducts.length === 0 ? (
              <p className="mt-4 text-xs text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)]">Aucune vente payée pour le moment.</p>
            ) : (
              <div className="mt-4 space-y-3">
                {topProducts.map((p) => (
                  <div key={p.title} className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-[var(--pf-text)] [font-family:var(--pf-font-body)]">{p.title}</p>
                      <p className="text-[10px] text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)]">{p.count} vente(s)</p>
                    </div>
                    <span className="text-[10px] font-bold text-[var(--pf-text)] [font-family:var(--pf-font-body)]">{p.revenue.toLocaleString('fr-FR')} XOF</span>
                  </div>
                ))}
              </div>
            )}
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
            <option value="refunded">Remboursé</option>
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
                  {order.termsVersion ? (
                    <p className="mt-1 text-[10px] [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                      CGV {order.termsVersion}
                      {order.termsAcceptedAt ? ` · acceptées le ${formatOrderDate(order.termsAcceptedAt)}` : ''}
                    </p>
                  ) : null}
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
                    {order.paymentStatus === 'approved' ? (
                      <button type="button" onClick={() => markRefunded(order)} disabled={busyOrder === order.sessionId} className="rounded-full border px-3 py-1 text-[9px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)]" style={{ borderColor: 'rgba(180,83,9,0.35)', color: '#b45309' }}>Marquer remboursé</button>
                    ) : null}
                    {order.paymentStatus === 'refunded' ? (
                      <span className="text-[9px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)]" style={{ color: '#b45309' }}>Remboursé</span>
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
                      background:
                        product.status === 'published'
                          ? 'rgba(21, 128, 61, 0.1)'
                          : product.status === 'coming_soon'
                            ? 'rgba(180, 83, 9, 0.12)'
                            : 'var(--pf-line)',
                      color:
                        product.status === 'published'
                          ? 'var(--pf-status-good)'
                          : product.status === 'coming_soon'
                            ? '#b45309'
                            : 'var(--pf-text-soft)',
                    }}
                  >
                    {product.status === 'published'
                      ? 'Publié'
                      : product.status === 'coming_soon'
                        ? 'Bientôt'
                        : 'Brouillon'}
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

      <div className={`rounded-[28px] border border-[var(--pf-line)] bg-[var(--pf-panel)] p-6 ${shopTab !== 'bundles' ? 'hidden' : ''}`}>
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-lg font-black uppercase tracking-tighter [font-family:var(--pf-font-display)] text-[var(--pf-text)]">
              Packs de formations
            </h2>
            <p className="mt-1 text-xs leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
              Regroupez plusieurs formations et appliquez une remise. Le prix est calculé
              automatiquement à partir des formations publiées.
            </p>
          </div>
          <button
            type="button"
            onClick={() => openBundleModal()}
            className="flex items-center gap-2 rounded-full bg-[var(--pf-red)] px-6 py-3 text-[10px] font-black uppercase tracking-widest text-[var(--pf-on-red)] [font-family:var(--pf-font-body)]"
          >
            <PlusIcon className="h-4 w-4" />
            Nouveau pack
          </button>
        </div>

        {bundleFeedback && (
          <p
            className="mt-4 text-xs font-bold [font-family:var(--pf-font-body)]"
            style={{ color: bundleFeedback.type === 'success' ? 'var(--pf-status-good)' : 'var(--pf-status-bad)' }}
            role="status"
          >
            {bundleFeedback.message}
          </p>
        )}

        {bundlesLoading ? (
          <p className="mt-6 text-xs text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)]">Chargement…</p>
        ) : bundles.length === 0 ? (
          <p className="mt-6 rounded-2xl border border-[var(--pf-line)] px-5 py-6 text-center text-xs [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
            Aucun pack pour le moment.
          </p>
        ) : (
          <div className="mt-6 space-y-3">
            {bundles.map((bundle) => {
              const pricing = bundle.pricing || {};
              const problems = [
                ...(pricing.missing || []).map((id) => `Formation introuvable : ${id}`),
                ...(pricing.unpublished || []).map((id) => `Formation non publiée : ${id}`),
              ];
              return (
                <div
                  key={bundle.id}
                  className="flex flex-col gap-3 rounded-2xl border border-[var(--pf-line)] bg-[var(--pf-ink)] p-4 md:flex-row md:items-center md:justify-between"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold [font-family:var(--pf-font-body)] text-[var(--pf-text)]">
                      {bundle.title}
                    </p>
                    <p className="mt-1 text-[10px] uppercase tracking-widest [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                      /{bundle.slug} · {bundle.productIds?.length || 0} formations ·{' '}
                      {bundle.status === 'published' ? 'Publié' : 'Brouillon'} ·{' '}
                      {pricing.ok
                        ? `${formatPrice(pricing.price, pricing.currency, 'fr')} (−${pricing.discountPercent}%)`
                        : 'Non vendable'}
                    </p>
                    {problems.length > 0 && (
                      <p className="mt-1 text-[10px] [font-family:var(--pf-font-body)] text-[var(--pf-status-bad)]">
                        {problems.join(' · ')}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-none items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openBundleModal(bundle)}
                      className="rounded-lg border border-[var(--pf-line)] p-2 text-[var(--pf-text-soft)] hover:text-[var(--pf-red)]"
                      aria-label="Modifier le pack"
                    >
                      <PencilIcon className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteBundle(bundle)}
                      className="rounded-lg border border-[var(--pf-line)] p-2 text-[var(--pf-text-soft)] hover:text-[var(--pf-red)]"
                      aria-label="Supprimer le pack"
                    >
                      <TrashIcon className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className={`rounded-[28px] border border-[var(--pf-line)] bg-[var(--pf-panel)] p-6 ${shopTab !== 'waitlist' ? 'hidden' : ''}`}>
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-lg font-black uppercase tracking-tighter [font-family:var(--pf-font-display)] text-[var(--pf-text)]">
              Liste d’attente
            </h2>
            <p className="mt-1 text-xs leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
              Personnes intéressées par une formation « Bientôt disponible ».
            </p>
          </div>
          <button
            type="button"
            onClick={exportWaitlist}
            className="rounded-full border border-[var(--pf-line)] px-5 py-3 text-[10px] font-bold uppercase tracking-widest text-[var(--pf-text)] [font-family:var(--pf-font-body)]"
          >
            Exporter CSV
          </button>
        </div>

        {waitlistFeedback && (
          <p
            className="mt-4 text-xs font-bold [font-family:var(--pf-font-body)]"
            style={{ color: waitlistFeedback.type === 'success' ? 'var(--pf-status-good)' : 'var(--pf-status-bad)' }}
            role="status"
          >
            {waitlistFeedback.message}
          </p>
        )}

        {waitlistLoading ? (
          <p className="mt-6 text-xs text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)]">Chargement…</p>
        ) : waitlistEntries.length === 0 ? (
          <p className="mt-6 rounded-2xl border border-[var(--pf-line)] px-5 py-6 text-center text-xs [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
            Aucune inscription pour le moment.
          </p>
        ) : (
          <div className="mt-6 space-y-2">
            {waitlistEntries.map((entry) => (
              <div
                key={`${entry.email}-${entry.productId}`}
                className="flex flex-col gap-2 rounded-xl border border-[var(--pf-line)] px-4 py-3 text-xs [font-family:var(--pf-font-body)] text-[var(--pf-text)] md:flex-row md:items-center md:justify-between"
              >
                <div className="min-w-0">
                  <p className="truncate font-bold">
                    {entry.email}
                    {entry.name ? ` · ${entry.name}` : ''}
                  </p>
                  <p className="mt-1 text-[10px] uppercase tracking-widest text-[var(--pf-text-soft)]">
                    {entry.productTitle || entry.productId} · {entry.lang || 'fr'} ·{' '}
                    {formatOrderDate(entry.createdAt)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => deleteWaitlistEntry(entry)}
                  disabled={waitlistBusy === `${entry.email}-${entry.productId}`}
                  className="rounded-full border border-[var(--pf-line)] px-3 py-1 text-[9px] font-bold uppercase tracking-widest text-[var(--pf-status-bad)] disabled:opacity-40"
                >
                  Supprimer
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className={`rounded-[28px] border border-[var(--pf-line)] bg-[var(--pf-panel)] p-6 ${shopTab !== 'reviews' ? 'hidden' : ''}`}>
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-lg font-black uppercase tracking-tighter [font-family:var(--pf-font-display)] text-[var(--pf-text)]">
              Avis des acheteurs
            </h2>
            <p className="mt-1 text-xs leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
              Les avis sont déposés après un paiement confirmé. Validez-les avant publication.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={reviewFilter}
              onChange={(event) => setReviewFilter(event.target.value)}
              aria-label="Filtrer les avis"
              className="rounded-full border border-[var(--pf-line)] bg-[var(--pf-ink)] px-4 py-3 text-[10px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)] text-[var(--pf-text)]"
            >
              <option value="">Tous</option>
              <option value="pending">En attente</option>
              <option value="approved">Publiés</option>
              <option value="rejected">Rejetés</option>
            </select>
            <button
              type="button"
              onClick={loadReviews}
              className="rounded-full border border-[var(--pf-line)] px-5 py-3 text-[10px] font-bold uppercase tracking-widest text-[var(--pf-text)] [font-family:var(--pf-font-body)]"
            >
              Actualiser
            </button>
          </div>
        </div>

        {reviewFeedback && (
          <p
            className="mt-4 text-xs font-bold [font-family:var(--pf-font-body)]"
            style={{ color: reviewFeedback.type === 'success' ? 'var(--pf-status-good)' : 'var(--pf-status-bad)' }}
            role="status"
          >
            {reviewFeedback.message}
          </p>
        )}

        {reviewsLoading ? (
          <p className="mt-6 text-xs text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)]">Chargement…</p>
        ) : reviews.length === 0 ? (
          <p className="mt-6 rounded-2xl border border-[var(--pf-line)] px-5 py-6 text-center text-xs [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
            Aucun avis pour le moment.
          </p>
        ) : (
          <div className="mt-6 space-y-3">
            {reviews
              .filter((review) => !reviewFilter || review.status === reviewFilter)
              .map((review) => (
                <div
                  key={review.id}
                  className="rounded-2xl border border-[var(--pf-line)] bg-[var(--pf-ink)] p-4"
                >
                  <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <p className="truncate text-sm font-bold [font-family:var(--pf-font-body)] text-[var(--pf-text)]">
                          {review.productTitle || review.productId}
                        </p>
                        <span
                          className="flex-none rounded-full px-2 py-0.5 text-[9px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)]"
                          style={{
                            background:
                              review.status === 'approved'
                                ? 'rgba(21, 128, 61, 0.1)'
                                : review.status === 'rejected'
                                  ? 'rgba(185, 28, 28, 0.1)'
                                  : 'rgba(180, 83, 9, 0.12)',
                            color:
                              review.status === 'approved'
                                ? 'var(--pf-status-good)'
                                : review.status === 'rejected'
                                  ? 'var(--pf-status-bad)'
                                  : '#b45309',
                          }}
                        >
                          {REVIEW_STATUS_LABELS[review.status] || review.status}
                        </span>
                      </div>
                      <p className="mt-1 text-[10px] uppercase tracking-widest [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                        <span aria-label={`${review.rating} sur 5`}>
                          {'★'.repeat(review.rating)}
                          {'☆'.repeat(5 - review.rating)}
                        </span>
                        {' · '}
                        {review.author || 'Acheteur vérifié'}
                        {' · '}
                        {formatOrderDate(review.createdAt)}
                      </p>
                      {review.comment && (
                        <p className="mt-2 whitespace-pre-line text-xs leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                          {review.comment}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-none flex-wrap items-center gap-2">
                      {review.status !== 'approved' && (
                        <button
                          type="button"
                          onClick={() => moderateReview(review, 'approved')}
                          disabled={reviewBusy === `${review.id}-approved`}
                          className="rounded-full bg-[var(--pf-red)] px-3 py-1.5 text-[9px] font-black uppercase tracking-widest text-[var(--pf-on-red)] disabled:opacity-40"
                        >
                          Approuver
                        </button>
                      )}
                      {review.status !== 'rejected' && (
                        <button
                          type="button"
                          onClick={() => moderateReview(review, 'rejected')}
                          disabled={reviewBusy === `${review.id}-rejected`}
                          className="rounded-full border border-[var(--pf-line)] px-3 py-1.5 text-[9px] font-bold uppercase tracking-widest text-[var(--pf-text-soft)] disabled:opacity-40"
                        >
                          Rejeter
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => deleteReview(review)}
                        disabled={reviewBusy === `${review.id}-delete`}
                        className="rounded-full border border-[var(--pf-line)] px-3 py-1.5 text-[9px] font-bold uppercase tracking-widest text-[var(--pf-status-bad)] disabled:opacity-40"
                      >
                        Supprimer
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

                      {field.key === 'image' && (
                        <>
                          <ImageUploadField
                            id="shop-image-upload"
                            value={formData.image}
                            onChange={(url) => setFormData((previous) => ({ ...previous, image: url }))}
                          />
                          {formData.image && (
                            <img
                              src={formData.image}
                              alt=""
                              className="mt-3 aspect-[16/10] w-full max-w-md rounded-lg border border-[var(--pf-line)] object-cover"
                            />
                          )}
                        </>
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

      <AnimatePresence>
        {isBundleModalOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 md:p-6">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={closeBundleModal}
              className="pf-overlay"
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-[28px] border border-[var(--pf-line)] bg-[var(--pf-panel)] p-8 md:p-10"
            >
              <h2 className="mb-8 text-2xl font-black uppercase tracking-tighter [font-family:var(--pf-font-display)] text-[var(--pf-text)]">
                {editingBundleId ? 'Modifier' : 'Ajouter'} un pack
              </h2>

              {bundleFeedback?.type === 'error' && (
                <p className="mb-4 text-xs font-bold [font-family:var(--pf-font-body)] text-[var(--pf-status-bad)]" role="alert">
                  {bundleFeedback.message}
                </p>
              )}

              <form onSubmit={saveBundle}>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div className="md:col-span-2">
                    <label htmlFor="bundle-title" className="ml-1 block text-[10px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                      Titre *
                    </label>
                    <input
                      id="bundle-title"
                      type="text"
                      value={bundleForm.title}
                      onChange={(event) => setBundleForm({ ...bundleForm, title: event.target.value })}
                      placeholder="Ex : Pack Créer & Vendre sa Formation"
                      className="mt-2 w-full rounded-lg border border-[var(--pf-line)] bg-[var(--pf-ink)] px-4 py-3 text-sm text-[var(--pf-text)] outline-none [font-family:var(--pf-font-body)] focus:border-[var(--pf-red)]"
                    />
                  </div>

                  <div>
                    <label htmlFor="bundle-slug" className="ml-1 block text-[10px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                      Slug (URL)
                    </label>
                    <input
                      id="bundle-slug"
                      type="text"
                      value={bundleForm.slug}
                      onChange={(event) => setBundleForm({ ...bundleForm, slug: event.target.value })}
                      placeholder="Généré depuis le titre si vide"
                      className="mt-2 w-full rounded-lg border border-[var(--pf-line)] bg-[var(--pf-ink)] px-4 py-3 text-sm text-[var(--pf-text)] outline-none [font-family:var(--pf-font-body)] focus:border-[var(--pf-red)]"
                    />
                  </div>

                  <div>
                    <label htmlFor="bundle-image" className="ml-1 block text-[10px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                      Image de couverture (URL ou fichier)
                    </label>
                    <input
                      id="bundle-image"
                      type="text"
                      value={bundleForm.image}
                      onChange={(event) => setBundleForm({ ...bundleForm, image: event.target.value })}
                      placeholder="https://… ou /images/…"
                      className="mt-2 w-full rounded-lg border border-[var(--pf-line)] bg-[var(--pf-ink)] px-4 py-3 text-sm text-[var(--pf-text)] outline-none [font-family:var(--pf-font-body)] focus:border-[var(--pf-red)]"
                    />
                    <ImageUploadField
                      id="bundle-image-upload"
                      value={bundleForm.image}
                      onChange={(url) => setBundleForm((previous) => ({ ...previous, image: url }))}
                    />
                    {bundleForm.image && (
                      <img
                        src={bundleForm.image}
                        alt=""
                        className="mt-3 aspect-[16/10] w-full max-w-md rounded-lg border border-[var(--pf-line)] object-cover"
                      />
                    )}
                  </div>

                  <div className="md:col-span-2">
                    <label htmlFor="bundle-subtitle" className="ml-1 block text-[10px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                      Accroche
                    </label>
                    <input
                      id="bundle-subtitle"
                      type="text"
                      value={bundleForm.subtitle}
                      onChange={(event) => setBundleForm({ ...bundleForm, subtitle: event.target.value })}
                      placeholder="Une phrase qui résume le pack"
                      className="mt-2 w-full rounded-lg border border-[var(--pf-line)] bg-[var(--pf-ink)] px-4 py-3 text-sm text-[var(--pf-text)] outline-none [font-family:var(--pf-font-body)] focus:border-[var(--pf-red)]"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label htmlFor="bundle-description" className="ml-1 block text-[10px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                      Description
                    </label>
                    <textarea
                      id="bundle-description"
                      rows={4}
                      value={bundleForm.description}
                      onChange={(event) => setBundleForm({ ...bundleForm, description: event.target.value })}
                      placeholder="Décrivez ce que le pack apporte…"
                      className="mt-2 w-full rounded-lg border border-[var(--pf-line)] bg-[var(--pf-ink)] px-4 py-3 text-sm text-[var(--pf-text)] outline-none [font-family:var(--pf-font-body)] focus:border-[var(--pf-red)]"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label htmlFor="bundle-faq" className="ml-1 block text-[10px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                      FAQ (une ligne = Question | Réponse)
                    </label>
                    <textarea
                      id="bundle-faq"
                      rows={6}
                      value={bundleForm.faqText || ''}
                      onChange={(event) => setBundleForm({ ...bundleForm, faqText: event.target.value })}
                      placeholder="Comment accéder aux formations ? | Après paiement, vous recevez un e-mail avec vos liens personnels."
                      className="mt-2 w-full rounded-lg border border-[var(--pf-line)] bg-[var(--pf-ink)] px-4 py-3 text-sm text-[var(--pf-text)] outline-none [font-family:var(--pf-font-body)] focus:border-[var(--pf-red)]"
                    />
                  </div>

                  <div>
                    <label htmlFor="bundle-discount" className="ml-1 block text-[10px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                      Remise (%)
                    </label>
                    <input
                      id="bundle-discount"
                      type="number"
                      min="0"
                      max="90"
                      value={bundleForm.discountPercent}
                      onChange={(event) => setBundleForm({ ...bundleForm, discountPercent: event.target.value })}
                      className="mt-2 w-full rounded-lg border border-[var(--pf-line)] bg-[var(--pf-ink)] px-4 py-3 text-sm text-[var(--pf-text)] outline-none [font-family:var(--pf-font-body)] focus:border-[var(--pf-red)]"
                    />
                  </div>

                  <div>
                    <label htmlFor="bundle-price" className="ml-1 block text-[10px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                      Prix imposé (facultatif)
                    </label>
                    <input
                      id="bundle-price"
                      type="number"
                      value={bundleForm.price}
                      onChange={(event) => setBundleForm({ ...bundleForm, price: event.target.value })}
                      placeholder="Vide = calcul automatique"
                      className="mt-2 w-full rounded-lg border border-[var(--pf-line)] bg-[var(--pf-ink)] px-4 py-3 text-sm text-[var(--pf-text)] outline-none [font-family:var(--pf-font-body)] focus:border-[var(--pf-red)]"
                    />
                  </div>

                  <div>
                    <label htmlFor="bundle-currency" className="ml-1 block text-[10px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                      Devise
                    </label>
                    <select
                      id="bundle-currency"
                      value={bundleForm.currency}
                      onChange={(event) => setBundleForm({ ...bundleForm, currency: event.target.value })}
                      className="mt-2 w-full rounded-lg border border-[var(--pf-line)] bg-[var(--pf-ink)] px-4 py-3 text-sm text-[var(--pf-text)] outline-none [font-family:var(--pf-font-body)] focus:border-[var(--pf-red)]"
                    >
                      <option value="XOF">FCFA (XOF)</option>
                      <option value="XAF">FCFA (XAF)</option>
                      <option value="EUR">Euro</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="bundle-status" className="ml-1 block text-[10px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                      Statut
                    </label>
                    <select
                      id="bundle-status"
                      value={bundleForm.status}
                      onChange={(event) => setBundleForm({ ...bundleForm, status: event.target.value })}
                      className="mt-2 w-full rounded-lg border border-[var(--pf-line)] bg-[var(--pf-ink)] px-4 py-3 text-sm text-[var(--pf-text)] outline-none [font-family:var(--pf-font-body)] focus:border-[var(--pf-red)]"
                    >
                      <option value="published">Publié</option>
                      <option value="draft">Brouillon</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="bundle-order" className="ml-1 block text-[10px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                      Ordre d’affichage
                    </label>
                    <input
                      id="bundle-order"
                      type="number"
                      value={bundleForm.order}
                      onChange={(event) => setBundleForm({ ...bundleForm, order: event.target.value })}
                      className="mt-2 w-full rounded-lg border border-[var(--pf-line)] bg-[var(--pf-ink)] px-4 py-3 text-sm text-[var(--pf-text)] outline-none [font-family:var(--pf-font-body)] focus:border-[var(--pf-red)]"
                    />
                  </div>

                  <div className="flex items-end">
                    <label className="flex items-center gap-3 text-sm [font-family:var(--pf-font-body)] text-[var(--pf-text)]">
                      <input
                        type="checkbox"
                        checked={Boolean(bundleForm.featured)}
                        onChange={(event) => setBundleForm({ ...bundleForm, featured: event.target.checked })}
                        className="h-4 w-4 rounded border-[var(--pf-line)] text-[var(--pf-red)] focus:ring-[var(--pf-red)]"
                      />
                      Mettre en avant
                    </label>
                  </div>

                  <div className="md:col-span-2">
                    <p className="ml-1 text-[10px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                      Formations incluses * ({bundleForm.productIds.length})
                    </p>
                    <div className="mt-2 max-h-52 space-y-2 overflow-y-auto rounded-lg border border-[var(--pf-line)] p-3">
                      {products.length === 0 ? (
                        <p className="text-xs [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                          Créez d’abord des formations.
                        </p>
                      ) : (
                        products.map((product) => {
                          const checked = bundleForm.productIds.includes(product.id);
                          return (
                            <label
                              key={product.id}
                              className="flex cursor-pointer items-center gap-3 rounded-lg px-2 py-1.5 text-xs [font-family:var(--pf-font-body)] text-[var(--pf-text)] hover:bg-[var(--pf-ink)]"
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() =>
                                  setBundleForm((prev) => ({
                                    ...prev,
                                    productIds: checked
                                      ? prev.productIds.filter((id) => id !== product.id)
                                      : [...prev.productIds, product.id],
                                  }))
                                }
                                className="h-4 w-4 rounded border-[var(--pf-line)] text-[var(--pf-red)] focus:ring-[var(--pf-red)]"
                              />
                              <span className="min-w-0 flex-1 truncate">{product.title}</span>
                              <span className="flex-none text-[10px] text-[var(--pf-text-soft)]">
                                {formatPrice(product.price, product.currency, 'fr')}
                              </span>
                              <span
                                className="flex-none rounded-full px-2 py-0.5 text-[8px] font-bold uppercase tracking-widest"
                                style={{
                                  background: product.status === 'published' ? 'rgba(21, 128, 61, 0.1)' : 'var(--pf-line)',
                                  color: product.status === 'published' ? 'var(--pf-status-good)' : 'var(--pf-text-soft)',
                                }}
                              >
                                {product.status === 'published'
                                  ? 'Publié'
                                  : product.status === 'coming_soon'
                                    ? 'Bientôt'
                                    : 'Brouillon'}
                              </span>
                            </label>
                          );
                        })
                      )}
                    </div>
                    <p className="mt-2 text-[10px] text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)]">
                      Le pack n’est vendable qu’avec au moins deux formations publiées dans la même devise.
                    </p>
                  </div>
                </div>

                <div className="mt-8 flex gap-4">
                  <button
                    type="button"
                    onClick={closeBundleModal}
                    className="flex-1 rounded-lg border border-[var(--pf-line)] py-4 text-[10px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]"
                  >
                    Annuler
                  </button>
                  <button
                    type="submit"
                    disabled={bundleSaving}
                    className="flex-1 rounded-lg bg-[var(--pf-red)] py-4 text-[10px] font-black uppercase tracking-widest text-[var(--pf-on-red)] shadow-xl shadow-[var(--pf-red)]/20 disabled:opacity-50 [font-family:var(--pf-font-body)]"
                  >
                    {bundleSaving ? 'Enregistrement…' : 'Valider'}
                  </button>
                </div>
              </form>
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
