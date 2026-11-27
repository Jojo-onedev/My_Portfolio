import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { vi, describe, it, expect, beforeEach } from 'vitest';
import { send } from '@emailjs/browser';
import Contact from '../Contact/Contact';

describe('Contact Form', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.resetModules();
    send.mockResolvedValue({ status: 200, text: 'OK' });
  });

  it('renders all form fields with labels', () => {
    render(<Contact />);
    
    expect(screen.getByLabelText(/Votre Nom|Your Name/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Votre Email|Your Email/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Objet du message|Message Subject/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Comment puis-je vous aider|How can I help you/i)).toBeInTheDocument();
  });

  it('has submit button', () => {
    render(<Contact />);
    
    expect(screen.getByRole('button', { name: /Envoyer mon message|Send Message/i })).toBeInTheDocument();
  });

  it('has email and WhatsApp contact links', () => {
    render(<Contact />);
    
    expect(screen.getByRole('link', { name: /bationojonathan5@gmail.com/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /\+226 64 74 02 66/i })).toBeInTheDocument();
  });

  it('displays success message when emailjs.send succeeds', async () => {
    render(<Contact />);
    
    fireEvent.change(screen.getByLabelText(/Votre Nom|Your Name/i), { target: { value: 'Test User' } });
    fireEvent.change(screen.getByLabelText(/Votre Email|Your Email/i), { target: { value: 'test@example.com' } });
    fireEvent.change(screen.getByLabelText(/Objet du message|Message Subject/i), { target: { value: 'Test Subject' } });
    fireEvent.change(screen.getByLabelText(/Comment puis-je vous aider|How can I help you/i), { target: { value: 'Test message content' } });
    
    const submitBtn = screen.getByRole('button', { name: /Envoyer mon message|Send Message/i });
    await act(async () => {
      fireEvent.click(submitBtn);
    });
    
    await waitFor(() => {
      expect(send).toHaveBeenCalled();
    });
    
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/Message reçu/i);
    });
  });

  it('displays error message when emailjs.send fails', async () => {
    send.mockRejectedValueOnce(new Error('Network error'));
    
    render(<Contact />);
    
    fireEvent.change(screen.getByLabelText(/Votre Nom|Your Name/i), { target: { value: 'Test User' } });
    fireEvent.change(screen.getByLabelText(/Votre Email|Your Email/i), { target: { value: 'test@example.com' } });
    fireEvent.change(screen.getByLabelText(/Objet du message|Message Subject/i), { target: { value: 'Test Subject' } });
    fireEvent.change(screen.getByLabelText(/Comment puis-je vous aider|How can I help you/i), { target: { value: 'Test message content' } });
    
    const submitBtn = screen.getByRole('button', { name: /Envoyer mon message|Send Message/i });
    await act(async () => {
      fireEvent.click(submitBtn);
    });
    
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/Erreur lors de l'envoi|Network error/i);
    });
  });
});