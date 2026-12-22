import { describe, it, expect } from 'vitest';
import {
  buildInvoiceData,
  buildInvoicePdf,
  formatInvoiceDate,
  formatInvoiceNumber,
  toPdfText,
} from './_invoice.js';

const SESSION = {
  id: '26120714090582551490',
  amount: 22500,
  currency: 'XOF',
  external_reference: 'course-abc-123',
  description: 'Pack Créer & Vendre',
  metadata: {
    product_id: 'bundle-1',
    product_type: 'bundle',
    product_title: 'Pack Créer & Vendre',
    bundle_id: 'bundle-1',
    bundle_title: 'Pack Créer & Vendre',
    product_ids: 'p1,p2',
    buyer_email: 'awa@example.com',
    buyer_name: 'Awa Traoré',
    subtotal_amount: 25000,
    discount_amount: 2500,
    coupon_code: 'LANCE10',
    lang: 'fr',
  },
};

const ORDER = {
  sessionId: SESSION.id,
  buyerEmail: 'awa@example.com',
  buyerName: 'Awa Traoré',
  productTitle: 'Pack Créer & Vendre',
  productType: 'bundle',
  bundleTitle: 'Pack Créer & Vendre',
  productIds: ['p1', 'p2'],
  amount: 22500,
  subtotalAmount: 25000,
  discountAmount: 2500,
  couponCode: 'LANCE10',
  currency: 'XOF',
  lang: 'fr',
  invoiceNumber: 'FAC-20261211-ABCDEF',
  invoiceIssuedAt: '2026-12-11T10:00:00.000Z',
};

describe('invoice view-model', () => {
  it('builds a French receipt with the persisted number and discount', () => {
    const data = buildInvoiceData({
      session: SESSION,
      order: ORDER,
      now: new Date('2026-12-12T00:00:00.000Z'),
    });

    expect(data.number).toBe('FAC-20261211-ABCDEF');
    expect(data.lang).toBe('fr');
    expect(data.subtotal).toBe(25000);
    expect(data.discount).toBe(2500);
    expect(data.total).toBe(22500);
    expect(data.couponCode).toBe('LANCE10');
    expect(data.line.label).toContain('Pack');
    expect(data.line.detail).toContain('2 formations');
    expect(data.seller.email).toContain('@');
    expect(data.buyer.email).toBe('awa@example.com');
    expect(data.labels.invoice).toBe('FACTURE');
    expect(data.labels.total).toBe('Total réglé');
  });

  it('derives the totals from metadata when no order row exists', () => {
    const data = buildInvoiceData({
      session: SESSION,
      order: null,
      now: new Date('2026-12-11T10:00:00.000Z'),
    });

    expect(data.subtotal).toBe(25000);
    expect(data.discount).toBe(2500);
    expect(data.total).toBe(22500);
    expect(data.line.label).toContain('Pack');
    expect(data.number).toMatch(/^FAC-\d{8}-[A-Z0-9]{6}$/);
  });

  it('uses English labels when the order language is English', () => {
    const data = buildInvoiceData({
      session: SESSION,
      order: { ...ORDER, lang: 'en' },
      now: new Date('2026-12-11T10:00:00.000Z'),
    });

    expect(data.labels.invoice).toBe('INVOICE');
    expect(data.labels.total).toBe('Total paid');
    expect(data.line.detail).toContain('2 courses');
  });

  it('builds a multi-line receipt for cart orders', () => {
    const data = buildInvoiceData({
      session: {
        ...SESSION,
        amount: 46500,
        description: 'Commande (2 articles)',
        metadata: {
          ...SESSION.metadata,
          product_id: 'cart',
          product_type: 'cart',
          product_title: 'Commande (2 articles)',
          product_ids: 'p1,b1',
          bundle_id: '',
          bundle_title: '',
          subtotal_amount: 50000,
          discount_amount: 3500,
        },
      },
      order: {
        ...ORDER,
        productId: 'cart',
        productType: 'cart',
        productTitle: 'Commande (2 articles)',
        bundleTitle: '',
        productIds: ['p1', 'b1'],
        cartItems: [
          { id: 'p1', title: 'React de zéro', price: 15000, type: 'product' },
          { id: 'b1', title: 'Pack Web', price: 35000, type: 'bundle' },
        ],
        amount: 46500,
        subtotalAmount: 50000,
        discountAmount: 3500,
      },
    });

    expect(data.lines).toHaveLength(2);
    expect(data.lines[0]).toMatchObject({ label: 'React de zéro', unitPrice: 15000, total: 15000 });
    expect(data.lines[1]).toMatchObject({ label: 'Pack Web', unitPrice: 35000, total: 35000 });
    expect(data.line).toEqual(data.lines[0]);
    expect(data.total).toBe(46500);

    const pdf = buildInvoicePdf(data).toString('latin1');
    expect(pdf).toContain('React de z');
    expect(pdf).toContain('Pack Web');
  });

  it('builds a stable invoice number from the session id and date', () => {
    const date = new Date('2026-12-11T09:30:00.000Z');
    const number = formatInvoiceNumber(SESSION.id, date);
    expect(number).toBe(formatInvoiceNumber(SESSION.id, date));
    expect(number).toMatch(/^FAC-20261211-[A-Z0-9]{6}$/);
  });

  it('formats dates without throwing on invalid locales', () => {
    const date = new Date('2026-12-11T09:30:00.000Z');
    expect(formatInvoiceDate(date, 'fr')).toContain('2026');
    expect(formatInvoiceDate(date, 'en')).toContain('2026');
  });
});

describe('PDF text encoding', () => {
  it('replaces characters missing from WinAnsi', () => {
    expect(toPdfText('Prix 25\u202f000 \u20ac')).toBe('Prix 25 000 EUR');
    expect(toPdfText('\u2019\u0153uvre \u2014 test')).toBe("'oeuvre - test");
    expect(toPdfText(null)).toBe('');
  });
});

describe('PDF document', () => {
  it('produces a valid single-page PDF buffer', () => {
    const data = buildInvoiceData({ session: SESSION, order: ORDER });
    const pdf = buildInvoicePdf(data);
    const text = pdf.toString('latin1');

    expect(Buffer.isBuffer(pdf)).toBe(true);
    expect(text.startsWith('%PDF-1.4')).toBe(true);
    expect(text).toContain('/Type /Catalog');
    expect(text).toContain('/BaseFont /Helvetica');
    expect(text).toContain('FAC-20261211-ABCDEF');
    expect(text).toContain('Total r');
    expect(text.trimEnd().endsWith('%%EOF')).toBe(true);

    // The xref table must point inside the buffer.
    const startxref = Number(text.match(/startxref\s+(\d+)/)?.[1]);
    expect(startxref).toBeGreaterThan(0);
    expect(startxref).toBeLessThan(pdf.length);
    expect(text.slice(startxref, startxref + 4)).toBe('xref');
  });

  it('escapes parentheses in user supplied values', () => {
    const data = buildInvoiceData({
      session: {
        ...SESSION,
        description: 'Formation (spéciale)',
        metadata: { ...SESSION.metadata, product_title: 'Formation (spéciale)' },
      },
      order: { ...ORDER, productTitle: 'Formation (spéciale)', bundleTitle: 'Formation (spéciale)' },
    });
    const text = buildInvoicePdf(data).toString('latin1');
    expect(text).toContain('\\(spéciale\\)');
  });
});
