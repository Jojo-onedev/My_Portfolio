import { readProducts } from '../../_shopData.js';
import { addWaitlistEntry, isValidWaitlistEmail } from '../../_waitlist.js';
import { buildWaitlistEmail, getMailerooConfig, sendMail } from '../../_email.js';
import { readEmailTemplates, applyEmailTemplate } from '../../_emailTemplates.js';
import { enforceRateLimit } from '../../_rateLimit.js';

function readBody(body) {
  if (typeof body === 'string') {
    try {
      return JSON.parse(body || '{}');
    } catch {
      return {};
    }
  }
  return body || {};
}

/** POST /api/shop/waitlist — capture an email for a coming-soon product. */
export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ error: 'Method not allowed' });
  }

  if (
    !(await enforceRateLimit(req, res, {
      namespace: 'shop:waitlist',
      limit: 10,
      windowSeconds: 600,
    }))
  ) {
    return undefined;
  }

  const body = readBody(req.body);
  const email = String(body.email || '').trim().toLowerCase();
  const productId = String(body.productId || '').trim();
  const lang = body.lang === 'en' ? 'en' : 'fr';
  const buyerName = String(body.name || '').trim().slice(0, 120);

  if (!isValidWaitlistEmail(email)) {
    return res.status(400).json({
      error: 'invalid_email',
      message: lang === 'en' ? 'Please enter a valid email address.' : 'Entrez une adresse e-mail valide.',
    });
  }

  if (!productId) {
    return res.status(400).json({ error: 'missing_product_id' });
  }

  try {
    const products = await readProducts();
    const product = products.find(
      (item) => String(item.id) === productId || item.slug === productId
    );

    if (!product || product.status !== 'coming_soon') {
      return res.status(404).json({
        error: 'product_not_available',
        message:
          lang === 'en'
            ? 'This product is not open for pre-sale.'
            : "Ce produit n'est pas encore ouvert aux préinscriptions.",
      });
    }

    const { entry, alreadyRegistered } = await addWaitlistEntry({
      email,
      productId: product.id,
      productTitle: product.title,
      productSlug: product.slug,
      lang,
    });

    // Best-effort confirmation: a mail failure must not lose the signup.
    if (!alreadyRegistered && getMailerooConfig().configured) {
      try {
        const emailTemplates = await readEmailTemplates().catch(() => null);
        const mail = applyEmailTemplate(buildWaitlistEmail({ productTitle: product.title, buyerName, lang }), {
          id: 'waitlist',
          lang,
          templates: emailTemplates,
          variables: { productTitle: product.title, buyerName: buyerName || '' },
        });
        await sendMail({
          to: entry.email,
          toName: buyerName,
          subject: mail.subject,
          html: mail.html,
          plain: mail.plain,
          tags: { type: 'waitlist_confirmation', product_id: String(product.id) },
        });
      } catch (error) {
        console.error('Waitlist confirmation email error:', error?.message || error);
      }
    }

    return res.status(200).json({
      ok: true,
      alreadyRegistered,
      message:
        lang === 'en'
          ? "You're on the list! We'll email you as soon as it opens."
          : "Vous êtes sur la liste ! Nous vous préviendrons dès l'ouverture.",
    });
  } catch (error) {
    console.error('Waitlist error:', error?.message || error);
    return res.status(500).json({
      error: 'waitlist_failed',
      message:
        lang === 'en'
          ? 'Your signup could not be saved. Please try again.'
          : "Votre inscription n'a pas pu être enregistrée. Réessayez.",
    });
  }
}
