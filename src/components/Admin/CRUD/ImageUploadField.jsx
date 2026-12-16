import React, { useRef, useState } from 'react';
import { adminFetch } from '../../../lib/api';
import {
  prepareProductImage,
  prepareProjectImage,
} from '../../../utils/imageUpload';

const TARGETS = {
  product: {
    prepare: prepareProductImage,
    folder: 'shop',
    label: '1600 × 1000 px (ratio 16:10)',
  },
  project: {
    prepare: prepareProjectImage,
    folder: 'projects',
    label: '1600 × 900 px (ratio 16:9)',
  },
};

/**
 * Visual uploader: picks a local image, crops/resizes it client-side and stores
 * it in Supabase Storage before filling the image URL field.
 */
const ImageUploadField = ({ id, value, onChange, variant = 'product' }) => {
  const target = TARGETS[variant] || TARGETS.product;
  const inputRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setError('');
    setBusy(true);
    try {
      const prepared = await target.prepare(file);
      const res = await adminFetch('/api/admin/uploads/image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dataUrl: prepared.dataUrl, folder: target.folder }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.hint || data.error || 'Téléversement impossible.');
      if (!data.url) throw new Error('Réponse serveur invalide.');
      onChange(data.url);
    } catch (err) {
      setError(err?.message || 'Téléversement impossible.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-3">
      <div className="flex flex-wrap items-center gap-3">
        <input
          ref={inputRef}
          id={id}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/avif"
          onChange={handleFile}
          disabled={busy}
          className="sr-only"
        />
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={busy}
          className="rounded-lg border border-[var(--pf-red)] px-4 py-2 text-[10px] font-black uppercase tracking-widest text-[var(--pf-red)] transition-colors hover:bg-[var(--pf-red)] hover:text-[var(--pf-on-red)] disabled:cursor-wait disabled:opacity-60 [font-family:var(--pf-font-body)]"
        >
          {busy ? 'Téléversement…' : value ? 'Remplacer l’image' : 'Téléverser une image'}
        </button>
        <span className="text-[10px] [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
          {target.label} · JPG, PNG, WebP · recadrage automatique
        </span>
      </div>
      {error && (
        <p
          role="alert"
          className="mt-2 text-[11px] font-bold [font-family:var(--pf-font-body)] text-[var(--pf-status-bad)]"
        >
          {error}
        </p>
      )}
    </div>
  );
};

export default ImageUploadField;
