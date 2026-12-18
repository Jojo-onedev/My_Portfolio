import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Contact from '../Contact/Contact';

const originalFetch = global.fetch;

function mockFetch({ postResponse } = {}) {
  global.fetch = vi.fn(async (url, options = {}) => {
    const target = String(url);
    if (target.endsWith('/api/settings')) {
      return { ok: true, json: async () => ({ settings: {} }) };
    }
    if (target.endsWith('/api/contact') && options.method === 'POST') {
      if (postResponse) return postResponse();
      return {
        ok: true,
        json: async () => ({
          ok: true,
          message: 'Merci ! Votre message a bien été envoyé. Je vous réponds rapidement.',
        }),
      };
    }
    if (target.endsWith('/api/contact')) {
      return { ok: true, json: async () => ({ ok: true, turnstileSiteKey: '' }) };
    }
    return { ok: false, json: async () => ({}) };
  });
}

function fillForm() {
  fireEvent.change(screen.getByLabelText(/Votre nom|Your name/i), { target: { value: 'Test User' } });
  fireEvent.change(screen.getByLabelText(/adresse e-mail|email address/i), {
    target: { value: 'test@example.com' },
  });
  fireEvent.change(screen.getByRole('combobox', { name: /Type de projet|Project type/i }), {
    target: { value: 'site-vitrine' },
  });
  fireEvent.change(screen.getByLabelText(/budget envisagé|estimated budget/i), {
    target: { value: 'À discuter' },
  });
  fireEvent.change(screen.getByLabelText(/Parlez-moi de votre projet|Tell me about your project/i), {
    target: { value: 'A new business website for my company' },
  });
}

describe('Contact form', () => {
  beforeEach(() => {
    mockFetch();
    vi.spyOn(window, 'open').mockImplementation(() => null);
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    global.fetch = originalFetch;
  });

  it('renders the project inquiry fields and direct contact links', () => {
    render(<Contact />);

    expect(screen.getByLabelText(/Votre nom|Your name/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/adresse e-mail|email address/i)).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: /Type de projet|Project type/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/budget envisagé|estimated budget/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Parlez-moi de votre projet|Tell me about your project/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /bationojonathan5@gmail.com/i })).toHaveAttribute(
      'href',
      'mailto:bationojonathan5@gmail.com'
    );
    expect(screen.getByRole('link', { name: /\+226 64 74 02 66/i })).toHaveAttribute(
      'href',
      'https://wa.me/22664740266'
    );
  });

  it('submits the inquiry to the server endpoint and shows a success message', async () => {
    render(<Contact />);
    fillForm();

    fireEvent.click(screen.getByRole('button', { name: /Envoyer mon message|Send my message/i }));

    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(/Merci|Thank you/i));

    const postCall = global.fetch.mock.calls.find(
      ([url, options]) => String(url).endsWith('/api/contact') && options?.method === 'POST'
    );
    expect(postCall).toBeTruthy();
    const body = JSON.parse(postCall[1].body);
    expect(body).toMatchObject({
      name: 'Test User',
      email: 'test@example.com',
      projectType: 'site-vitrine',
      budget: 'À discuter',
      message: 'A new business website for my company',
      website: '',
    });
    expect(screen.getByRole('link', { name: /WhatsApp/i })).toHaveAttribute(
      'href',
      expect.stringContaining('https://wa.me/22664740266?text=')
    );
  });

  it('shows the error and a prefilled WhatsApp fallback when delivery fails', async () => {
    mockFetch({
      postResponse: () => ({
        ok: false,
        json: async () => ({ error: 'delivery_unavailable', message: 'Le message n’a pas pu être envoyé.' }),
      }),
    });
    render(<Contact />);
    fillForm();

    fireEvent.click(screen.getByRole('button', { name: /Envoyer mon message|Send my message/i }));

    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(/n’a pas pu être envoyé/i));
    const link = screen.getByRole('link', { name: /WhatsApp/i });
    expect(link).toHaveAttribute('href', expect.stringContaining('https://wa.me/22664740266?text='));
    expect(decodeURIComponent(link.getAttribute('href'))).toContain('Test User');
  });

  it('opens FAQ answers independently instead of expanding every answer', () => {
    render(<Contact />);

    const summaries = screen.getAllByText(/Comment se déroule un projet|Puis-je demander une refonte|Comment définir le budget/i);
    const details = summaries.map((summary) => summary.closest('details'));

    fireEvent.click(summaries[0]);
    expect(details[0]).toHaveAttribute('open');
    expect(details[1]).not.toHaveAttribute('open');
    expect(details[2]).not.toHaveAttribute('open');

    fireEvent.click(summaries[1]);
    expect(details[0]).toHaveAttribute('open');
    expect(details[1]).toHaveAttribute('open');
    expect(details[2]).not.toHaveAttribute('open');
  });
});
