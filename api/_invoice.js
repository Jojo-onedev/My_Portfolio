import { LEGAL_ENTITY } from '../src/data/legal.js';

/**
 * Minimal, dependency-free PDF invoice generator.
 *
 * Vercel functions stay small and there is no native dependency. The document
 * uses the built-in Helvetica fonts and WinAnsi encoding, which covers French
 * accents. All values are escaped before being written to the content stream.
 */

const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;
const MARGIN = 48;

const CP1252_REPLACEMENTS = {
  '\u2018': "'",
  '\u2019': "'",
  '\u201c': '"',
  '\u201d': '"',
  '\u2013': '-',
  '\u2014': '-',
  '\u2026': '...',
  '\u00a0': ' ',
  '\u202f': ' ',
  '\u2009': ' ',
  '\u20ac': 'EUR',
  '\u0153': 'oe',
  '\u0152': 'OE',
};

/** Convert a JS string to WinAnsi-compatible text (latin1 buffer). */
export function toPdfText(value) {
  let text = String(value == null ? '' : value);
  Object.entries(CP1252_REPLACEMENTS).forEach(([from, to]) => {
    text = text.split(from).join(to);
  });
  return text.normalize('NFC');
}

function escapePdfString(value) {
  return toPdfText(value)
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')
    .replace(/[\r\n]+/g, ' ');
}

function pdfDate(date = new Date()) {
  const pad = (value) => String(value).padStart(2, '0');
  return (
    `D:${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}` +
    `${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`
  );
}

export function formatInvoiceNumber(sessionId, date = new Date()) {
  const pad = (value) => String(value).padStart(2, '0');
  const stamp = `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}`;
  const suffix = String(sessionId || '')
    .replace(/[^a-zA-Z0-9]/g, '')
    .slice(-6)
    .toUpperCase()
    .padEnd(6, '0');
  return `FAC-${stamp}-${suffix}`;
}

export function formatInvoiceDate(date = new Date(), lang = 'fr') {
  try {
    return new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'fr-FR', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    }).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

function formatAmount(amount, currency = 'XOF', lang = 'fr') {
  const value = Number(amount);
  if (!Number.isFinite(value)) return '';
  try {
    return new Intl.NumberFormat(lang === 'en' ? 'en-US' : 'fr-FR', {
      style: 'currency',
      currency: currency || 'XOF',
      maximumFractionDigits: 0,
    }).format(value);
  } catch {
    return `${Math.round(value)} ${currency}`;
  }
}

/** Build the invoice view-model from a verified SebPay session and our order. */
export function buildInvoiceData({ session, order = null, now = new Date() }) {
  const lang = order?.lang === 'en' ? 'en' : 'fr';
  const metadata = session?.metadata || {};
  const issuedAt = order?.invoiceIssuedAt ? new Date(order.invoiceIssuedAt) : now;
  const total = Number(session?.amount ?? order?.amount ?? 0) || 0;
  const subtotal =
    Number(order?.subtotalAmount ?? metadata.subtotal_amount ?? total) || total;
  const discount = Math.max(
    0,
    Number(order?.discountAmount ?? metadata.discount_amount ?? subtotal - total) || 0
  );
  const productTitle =
    order?.productTitle || metadata.product_title || session?.description || 'Formation';
  const productType = order?.productType || metadata.product_type || 'product';
  const isBundle = productType === 'bundle' || Boolean(metadata.bundle_id);
  const isCart = productType === 'cart';
  const bundleTitle = order?.bundleTitle || metadata.bundle_title || productTitle;
  const includedCount = Array.isArray(order?.productIds) && order.productIds.length
    ? order.productIds.length
    : String(metadata.product_ids || '')
        .split(',')
        .map((value) => value.trim())
        .filter(Boolean).length;

  let lines;
  if (isCart) {
    const cartItems = Array.isArray(order?.cartItems) ? order.cartItems : [];
    lines = cartItems.length
      ? cartItems.map((item) => ({
          label: item.title || (lang === 'en' ? 'Item' : 'Article'),
          detail: '',
          quantity: 1,
          unitPrice: Number(item.price) || 0,
          total: Number(item.price) || 0,
        }))
      : [
          {
            label:
              productTitle ||
              (lang === 'en' ? 'Order' : 'Commande'),
            detail: includedCount
              ? lang === 'en'
                ? `${includedCount} ${includedCount === 1 ? 'item' : 'items'}`
                : `${includedCount} ${includedCount === 1 ? 'article' : 'articles'}`
              : '',
            quantity: 1,
            unitPrice: subtotal,
            total: subtotal,
          },
        ];
  } else {
    lines = [
      {
        label: isBundle
          ? `${lang === 'en' ? 'Bundle' : 'Pack'} - ${bundleTitle}`
          : productTitle,
        detail: isBundle
          ? lang === 'en'
            ? `${includedCount} courses included`
            : `${includedCount} formations incluses`
          : '',
        quantity: 1,
        unitPrice: subtotal,
        total: subtotal,
      },
    ];
  }

  const number =
    order?.invoiceNumber || formatInvoiceNumber(session?.id || order?.sessionId, issuedAt);

  return {
    lang,
    number,
    issuedAt,
    currency: session?.currency || order?.currency || 'XOF',
    total,
    subtotal,
    discount,
    couponCode: order?.couponCode || metadata.coupon_code || '',
    reference: session?.external_reference || order?.reference || '',
    sessionId: session?.id || order?.sessionId || '',
    buyer: {
      name: order?.buyerName || metadata.buyer_name || '',
      email: order?.buyerEmail || metadata.buyer_email || '',
    },
    seller: {
      name: LEGAL_ENTITY.name,
      status: LEGAL_ENTITY.status,
      address: LEGAL_ENTITY.address,
      email: LEGAL_ENTITY.email,
      phone: LEGAL_ENTITY.phone,
    },
    lines,
    line: lines[0],
    labels: {
      invoice: lang === 'en' ? 'INVOICE' : 'FACTURE',
      receipt: lang === 'en' ? 'Payment receipt' : 'Reçu de paiement',
      billedTo: lang === 'en' ? 'Billed to' : 'Client',
      from: lang === 'en' ? 'Seller' : 'Vendeur',
      date: lang === 'en' ? 'Date' : 'Date',
      number: lang === 'en' ? 'Invoice no.' : 'Facture n°',
      reference: lang === 'en' ? 'Reference' : 'Référence',
      description: lang === 'en' ? 'Description' : 'Désignation',
      quantity: lang === 'en' ? 'Qty' : 'Qté',
      unitPrice: lang === 'en' ? 'Unit price' : 'Prix unitaire',
      amount: lang === 'en' ? 'Amount' : 'Montant',
      subtotal: lang === 'en' ? 'Subtotal' : 'Sous-total',
      discount: lang === 'en' ? 'Discount' : 'Remise',
      discountCode: lang === 'en' ? 'Promo code' : 'Code promo',
      total: lang === 'en' ? 'Total paid' : 'Total réglé',
      payment:
        lang === 'en'
          ? 'Payment processed by SebPay (Mobile Money or bank card).'
          : 'Paiement traité par SebPay (Mobile Money ou carte bancaire).',
      legal:
        lang === 'en'
          ? 'This document is generated automatically and serves as a payment receipt.'
          : 'Ce document est généré automatiquement et vaut reçu de paiement.',
    },
  };
}

function wrapText(text, maxChars) {
  const words = toPdfText(text).split(/\s+/).filter(Boolean);
  const lines = [];
  let current = '';

  words.forEach((word) => {
    if (!current) {
      current = word;
      return;
    }
    if (`${current} ${word}`.length <= maxChars) {
      current = `${current} ${word}`;
    } else {
      lines.push(current);
      current = word;
    }
  });

  if (current) lines.push(current);
  return lines.length ? lines : [''];
}

function buildContent(data) {
  const ops = [];
  const color = (r, g, b) => `${r} ${g} ${b} rg`;
  const text = (x, y, value, { size = 10, font = 'F1', hex = '0.10 0.02 0.04' } = {}) => {
    ops.push(`BT ${color(...hex.split(' ').map(Number))} /${font} ${size} Tf ${x} ${y} Td (${escapePdfString(value)}) Tj ET`);
  };
  const line = (x1, y1, x2, y2, width = 0.6, hex = '0.82 0.78 0.76') => {
    ops.push(
      `${width} w ${color(...hex.split(' ').map(Number))} ${x1} ${y1} m ${x2} ${y2} l S`
    );
  };
  const right = (y, value, options = {}) => {
    const size = options.size || 10;
    const width = toPdfText(value).length * size * 0.5;
    text(PAGE_WIDTH - MARGIN - width, y, value, options);
  };

  const { labels } = data;

  // Header band
  ops.push(`${color(0.53, 0.10, 0.10)} ${MARGIN} ${PAGE_HEIGHT - 92} ${PAGE_WIDTH - MARGIN * 2} 44 re f`);
  text(MARGIN + 16, PAGE_HEIGHT - 78, data.seller.name, { size: 16, font: 'F2', hex: '1 1 1' });
  text(MARGIN + 16, PAGE_HEIGHT - 56, data.seller.status, { size: 9, hex: '1 1 1' });
  rightAt(
    PAGE_HEIGHT - 70,
    labels.invoice,
    { size: 20, font: 'F2', hex: '1 1 1' },
    ops
  );

  // Invoice meta
  let y = PAGE_HEIGHT - 132;
  text(MARGIN, y, labels.receipt, { size: 11, font: 'F2' });
  y -= 22;
  text(MARGIN, y, `${labels.number} ${data.number}`, { size: 10 });
  y -= 15;
  text(MARGIN, y, `${labels.date} ${formatInvoiceDate(data.issuedAt, data.lang)}`, { size: 10 });
  y -= 15;
  if (data.reference) {
    text(MARGIN, y, `${labels.reference} ${data.reference}`, { size: 9, hex: '0.35 0.28 0.30' });
    y -= 15;
  }

  // Seller / buyer columns
  const colTop = y - 18;
  text(MARGIN, colTop, labels.from, { size: 9, font: 'F2', hex: '0.53 0.10 0.10' });
  text(MARGIN, colTop - 16, data.seller.name, { size: 10, font: 'F2' });
  text(MARGIN, colTop - 31, data.seller.address, { size: 9, hex: '0.35 0.28 0.30' });
  text(MARGIN, colTop - 46, data.seller.email, { size: 9, hex: '0.35 0.28 0.30' });
  text(MARGIN, colTop - 61, data.seller.phone, { size: 9, hex: '0.35 0.28 0.30' });

  const buyerX = PAGE_WIDTH / 2 + 10;
  text(buyerX, colTop, labels.billedTo, { size: 9, font: 'F2', hex: '0.53 0.10 0.10' });
  text(buyerX, colTop - 16, data.buyer.name || '-', { size: 10, font: 'F2' });
  text(buyerX, colTop - 31, data.buyer.email || '-', { size: 9, hex: '0.35 0.28 0.30' });

  // Items table
  const tableTop = colTop - 92;
  ops.push(`0.96 0.94 0.93 rg ${MARGIN} ${tableTop - 8} ${PAGE_WIDTH - MARGIN * 2} 24 re f`);
  text(MARGIN + 10, tableTop, labels.description, { size: 9, font: 'F2' });
  text(PAGE_WIDTH - MARGIN - 170, tableTop, labels.quantity, { size: 9, font: 'F2' });
  text(PAGE_WIDTH - MARGIN - 120, tableTop, labels.unitPrice, { size: 9, font: 'F2' });
  right(tableTop, labels.amount, { size: 9, font: 'F2' });

  let rowY = tableTop - 30;
  const lines = Array.isArray(data.lines) && data.lines.length ? data.lines : [data.line];
  lines.forEach((line) => {
    const itemText = wrapText(line.label, 44);
    itemText.forEach((part, index) => {
      text(MARGIN + 10, rowY - index * 13, part, { size: 10, font: index === 0 ? 'F2' : 'F1' });
    });
    if (line.detail) {
      text(MARGIN + 10, rowY - itemText.length * 13, line.detail, {
        size: 8,
        hex: '0.45 0.38 0.40',
      });
    }
    text(PAGE_WIDTH - MARGIN - 170, rowY, String(line.quantity), { size: 10 });
    text(
      PAGE_WIDTH - MARGIN - 120,
      rowY,
      formatAmount(line.unitPrice, data.currency, data.lang),
      { size: 9 }
    );
    right(rowY, formatAmount(line.total, data.currency, data.lang), { size: 9 });

    const rowHeight = 26 + itemText.length * 13 + (line.detail ? 10 : 0);
    rowY -= rowHeight;
  });
  const itemsBottom = rowY;
  line(MARGIN, itemsBottom, PAGE_WIDTH - MARGIN, itemsBottom);

  // Totals
  let totalY = itemsBottom - 26;
  const totalX = PAGE_WIDTH - MARGIN - 180;
  const totalLabel = (label, amount, options = {}) => {
    text(totalX, totalY, label, { size: 9, hex: '0.35 0.28 0.30' });
    right(totalY, amount, options);
    totalY -= 17;
  };

  totalLabel(labels.subtotal, formatAmount(data.subtotal, data.currency, data.lang));
  if (data.discount > 0) {
    totalLabel(
      `${labels.discount}${data.couponCode ? ` (${data.couponCode})` : ''}`,
      `-${formatAmount(data.discount, data.currency, data.lang)}`,
      { size: 9, hex: '0.53 0.10 0.10' }
    );
  }

  line(totalX, totalY + 4, PAGE_WIDTH - MARGIN, totalY + 4, 0.8);
  text(totalX, totalY - 12, labels.total, { size: 11, font: 'F2' });
  right(totalY - 12, formatAmount(data.total, data.currency, data.lang), {
    size: 13,
    font: 'F2',
    hex: '0.53 0.10 0.10',
  });

  // Footer
  const footerY = Math.max(80, totalY - 80);
  line(MARGIN, footerY, PAGE_WIDTH - MARGIN, footerY);
  text(MARGIN, footerY - 18, labels.payment, { size: 8, hex: '0.40 0.32 0.35' });
  text(MARGIN, footerY - 32, labels.legal, { size: 8, hex: '0.40 0.32 0.35' });
  text(MARGIN, footerY - 46, `ID: ${data.sessionId}`, { size: 7, hex: '0.55 0.48 0.50' });

  return ops.join('\n');
}

function rightAt(y, value, options, ops) {
  const size = options.size || 10;
  const width = toPdfText(value).length * size * 0.5;
  const x = PAGE_WIDTH - MARGIN - width;
  const hex = (options.hex || '0.10 0.02 0.04').split(' ').map(Number);
  ops.push(
    `BT ${hex[0]} ${hex[1]} ${hex[2]} rg /${options.font || 'F1'} ${size} Tf ${x} ${y} Td (${escapePdfString(value)}) Tj ET`
  );
}

/** Render the invoice as a Buffer containing a valid PDF document. */
export function buildInvoicePdf(data) {
  const content = buildContent(data);
  const contentBuffer = Buffer.from(content, 'latin1');

  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}] /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> /Contents 4 0 R >>`,
    `<< /Length ${contentBuffer.length} >>\nstream\n${content}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
    `<< /Title (${escapePdfString(`Facture ${data.number}`)}) /Author (${escapePdfString(data.seller.name)}) /Subject (${escapePdfString(data.line.label)}) /CreationDate (${pdfDate(data.issuedAt)}) /Producer (bationojonathan.me) >>`,
  ];

  const chunks = [];
  let size = 0;
  const push = (value) => {
    const buffer = Buffer.from(value, 'latin1');
    chunks.push(buffer);
    size += buffer.length;
  };

  push('%PDF-1.4\n%âãÏÓ\n');

  const offsets = [0];
  objects.forEach((object, index) => {
    offsets[index + 1] = size;
    push(`${index + 1} 0 obj\n${object}\nendobj\n`);
  });

  const xrefOffset = size;
  const xref = [
    'xref',
    `0 ${objects.length + 1}`,
    '0000000000 65535 f ',
    ...offsets.slice(1).map((offset) => `${String(offset).padStart(10, '0')} 00000 n `),
    'trailer',
    `<< /Size ${objects.length + 1} /Root 1 0 R /Info 7 0 R >>`,
    'startxref',
    String(xrefOffset),
    '%%EOF',
    '',
  ].join('\n');

  push(xref);
  return Buffer.concat(chunks);
}
