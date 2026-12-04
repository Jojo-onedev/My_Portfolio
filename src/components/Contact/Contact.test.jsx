import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Contact from '../Contact/Contact';

describe('Contact form', () => {
  beforeEach(() => {
    vi.spyOn(window, 'open').mockImplementation(() => null);
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  });

  afterEach(() => {
    vi.restoreAllMocks();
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

  it('opens WhatsApp with the validated inquiry details prefilled', async () => {
    render(<Contact />);

    fireEvent.change(screen.getByLabelText(/Votre nom|Your name/i), { target: { value: 'Test User' } });
    fireEvent.change(screen.getByLabelText(/adresse e-mail|email address/i), { target: { value: 'test@example.com' } });
    fireEvent.change(screen.getByRole('combobox', { name: /Type de projet|Project type/i }), {
      target: { value: 'site-vitrine' }
    });
    fireEvent.change(screen.getByLabelText(/budget envisagé|estimated budget/i), {
      target: { value: 'À discuter' }
    });
    fireEvent.change(screen.getByLabelText(/Parlez-moi de votre projet|Tell me about your project/i), {
      target: { value: 'A new business website' }
    });

    fireEvent.click(screen.getByRole('button', { name: /Continuer sur WhatsApp|Continue on WhatsApp/i }));

    await waitFor(() => expect(window.open).toHaveBeenCalledOnce());
    const [url, target, features] = window.open.mock.calls[0];
    expect(url).toContain('https://wa.me/22664740266?text=');
    expect(decodeURIComponent(url)).toContain('Test User');
    expect(decodeURIComponent(url)).toContain('test@example.com');
    expect(decodeURIComponent(url)).toContain('Site vitrine');
    expect(decodeURIComponent(url)).toContain('À discuter');
    expect(decodeURIComponent(url)).toContain('Bonjour Jonathan,');
    expect(decodeURIComponent(url)).toContain('A new business website');
    expect(target).toBe('_blank');
    expect(features).toBe('noopener,noreferrer');
    expect(screen.getByRole('status')).toHaveTextContent(/Votre message est prêt|Your message is ready/i);
    expect(screen.getByRole('link', { name: /Ouvrir WhatsApp|Open WhatsApp/i })).toBeInTheDocument();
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
