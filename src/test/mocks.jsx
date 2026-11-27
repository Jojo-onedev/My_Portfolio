import { vi } from 'vitest';

// Mock EmailJS
vi.mock('@emailjs/browser', () => {
  const send = vi.fn();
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
}));

// Mock react-i18next
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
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
        'hero.clients': 'Clients Satisfaits',
        'hero.realized': 'Projets Réalisés',
        'hero.experience': 'Experience',
      };
      return translations[key] || key;
    },
    i18n: { language: 'fr' },
  }),
  I18nextProvider: ({ children }) => children,
}));