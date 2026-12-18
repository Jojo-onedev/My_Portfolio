import { vi } from 'vitest';

// Mock EmailJS
vi.mock('@emailjs/browser', () => {
  const send = vi.fn(() => Promise.resolve({ status: 200, text: 'OK' }));
  const init = vi.fn();
  return {
    __esModule: true,
    default: { send, init },
    send,
    init,
  };
});

// Mock i18n
vi.mock('../../i18n', () => ({
  default: {
    t: (key) => {
      const translations = {
        'contact.configMissing': "Service d'email non configuré. Utilisez les liens directs ci-contre.",
        'contact.sendError': 'Erreur lors de l\'envoi. Veuillez utiliser les contacts directs.',
        'contact.successMsg': 'Message reçu !',
        'contact.errorMsg': 'Une erreur est survenue',
        'contact.formName': 'Votre Nom',
        'contact.formEmail': 'Votre Email',
        'contact.formSubject': 'Objet du message',
        'contact.formMessage': 'Comment puis-je vous aider ?',
        'contact.formSubmit': 'Envoyer mon message',
        'contact.sending': 'Envoi en cours...',
        'contact.emailLabel': 'Email Personnel',
        'contact.whatsappLabel': 'WhatsApp Fast Track',
      };
      return translations[key] || key;
    },
    language: 'fr',
  },
}));

// Mock gsap
vi.mock('gsap', () => {
  const registerPlugin = vi.fn();
  const mockGsap = {
    registerPlugin,
    context: vi.fn(() => ({ revert: vi.fn() })),
    from: vi.fn(),
    to: vi.fn(),
    timeline: vi.fn(() => ({
      to: vi.fn().mockReturnThis(),
      from: vi.fn().mockReturnThis(),
    })),
  };
  return {
    __esModule: true,
    gsap: mockGsap,
    registerPlugin,
  };
});

// Mock gsap/ScrollTrigger
vi.mock('gsap/ScrollTrigger', () => ({
  __esModule: true,
  ScrollTrigger: {},
  registerPlugin: vi.fn(),
}));

// Mock framer-motion
vi.mock('framer-motion', () => ({
  motion: {
    div: ({ children, ...props }) => <div {...props}>{children}</div>,
    span: ({ children, ...props }) => <span {...props}>{children}</span>,
    a: ({ children, ...props }) => <a {...props}>{children}</a>,
  },
  AnimatePresence: ({ children }) => children,
  useReducedMotion: () => false,
}));

// Mock react-i18next
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key, options) => {
      const translations = {
        'contact.configMissing': "Service d'email non configuré. Utilisez les liens directs ci-contre.",
        'contact.sendError': 'Erreur lors de l\'envoi. Veuillez utiliser les contacts directs.',
        'contact.successMsg': 'Message reçu !',
        'contact.errorMsg': 'Une erreur est survenue',
        'contact.formName': 'Votre Nom',
        'contact.formEmail': 'Votre Email',
        'contact.formSubject': 'Objet du message',
        'contact.formMessage': 'Comment puis-je vous aider ?',
        'contact.formSubmit': 'Envoyer mon message',
        'contact.sending': 'Envoi en cours...',
        'contact.emailLabel': 'Email Personnel',
        'contact.whatsappLabel': 'WhatsApp Fast Track',
        'hero.clients': 'Clients Satisfaits',
        'hero.realized': 'Projets Réalisés',
        'hero.experience': 'Experience',
        'home.contact.emailLabel': 'E-mail',
        'home.contact.whatsappLabel': 'WhatsApp',
        'home.contact.copy': 'Copier',
        'home.contact.location': 'Ouagadougou, Burkina Faso',
        'home.contact.formName': 'Votre nom',
        'home.contact.formEmail': 'Adresse e-mail',
        'home.contact.formType': 'Type de projet',
        'home.contact.formBudget': 'Budget envisagé',
        'home.contact.formMessage': 'Parlez-moi de votre projet',
        'home.contact.typePlaceholder': 'Choisir un type de projet',
        'home.contact.budgetPlaceholder': 'À préciser',
        'home.contact.submit': 'Envoyer mon message',
        'home.contact.sending': 'Envoi en cours...',
        'home.contact.hint': 'Votre message m’est envoyé directement.',
        'home.contact.success': 'Merci ! Votre message a bien été envoyé.',
        'home.contact.error': 'L’envoi a échoué. Réessayez ou contactez-moi sur WhatsApp.',
        'home.contact.whatsappFallback': 'Ou continuer sur WhatsApp',
        'home.contact.prepared': 'Votre message est prêt. Finalisez son envoi dans WhatsApp.',
        'home.contact.whatsappGreeting': 'Bonjour Jonathan,',
        'home.contact.openWhatsApp': 'Ouvrir WhatsApp',
        'home.contact.faqTitle': 'Questions fréquentes',
        'home.contact.faqs': [
          { question: 'Comment se déroule un projet ?', answer: 'Nous définissons ensemble les étapes.' },
          { question: 'Puis-je demander une refonte ?', answer: 'Oui, partagez vos besoins.' },
          { question: 'Comment définir le budget ?', answer: 'Le budget dépend du périmètre.' },
        ],
        'home.contact.projectTypes': [
          { value: 'site-vitrine', label: 'Site vitrine' },
          { value: 'application-web', label: 'Application web' },
          { value: 'e-commerce', label: 'Site e-commerce' },
          { value: 'autre', label: 'Autre' },
        ],
      };
      if (options?.returnObjects && translations[key] !== undefined) return translations[key];
      return translations[key] || key;
    },
    i18n: { language: 'fr' },
  }),
  I18nextProvider: ({ children }) => children,
}));