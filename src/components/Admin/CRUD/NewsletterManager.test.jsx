import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import NewsletterManager from './NewsletterManager';
import { adminFetch } from '../../../lib/api';

vi.mock('../../../lib/api', () => ({
  adminFetch: vi.fn(),
}));

const ENTRIES = [
  {
    email: 'ada@example.com',
    lang: 'fr',
    status: 'active',
    source: 'footer',
    createdAt: '2026-12-01T10:00:00.000Z',
    confirmedAt: '2026-12-01T10:02:00.000Z',
  },
  {
    email: 'john@example.com',
    lang: 'en',
    status: 'pending',
    source: 'home',
    createdAt: '2026-12-02T10:00:00.000Z',
  },
  {
    email: 'gone@example.com',
    lang: 'fr',
    status: 'unsubscribed',
    source: 'footer',
    createdAt: '2026-11-20T10:00:00.000Z',
    unsubscribedAt: '2026-11-25T10:00:00.000Z',
  },
];

describe('NewsletterManager', () => {
  beforeEach(() => {
    adminFetch.mockImplementation(async (url, options = {}) => {
      if (String(url).includes('format=csv')) {
        return { ok: true, blob: async () => new Blob(['email\nada@example.com']) };
      }
      if (options.method === 'DELETE') {
        return { ok: true, json: async () => ({ ok: true, removed: 1 }) };
      }
      return {
        ok: true,
        json: async () => ({
          entries: ENTRIES,
          summary: { total: 3, active: 1, pending: 1, unsubscribed: 1 },
        }),
      };
    });
  });

  it('loads subscribers, displays summary and filters by status', async () => {
    render(<NewsletterManager />);

    expect(await screen.findByText('ada@example.com')).toBeInTheDocument();
    expect(screen.getByText('john@example.com')).toBeInTheDocument();
    expect(screen.getByText('gone@example.com')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Désinscrits' }));
    expect(screen.getByText('gone@example.com')).toBeInTheDocument();
    expect(screen.queryByText('ada@example.com')).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Filtrer par langue'), { target: { value: 'en' } });
    fireEvent.click(screen.getByRole('button', { name: 'Tous les statuts' }));
    expect(screen.getByText('john@example.com')).toBeInTheDocument();
    expect(screen.queryByText('ada@example.com')).not.toBeInTheDocument();
  });

  it('deletes a subscriber after confirmation and reloads the list', async () => {
    render(<NewsletterManager />);
    await screen.findByText('ada@example.com');

    fireEvent.click(screen.getByRole('button', { name: 'Supprimer ada@example.com' }));

    await waitFor(() => {
      expect(adminFetch).toHaveBeenCalledWith(
        '/api/admin/newsletter?email=ada%40example.com',
        expect.objectContaining({ method: 'DELETE' })
      );
    });
    expect(await screen.findByText(/ada@example.com a été supprimé/i)).toBeInTheDocument();
  });

  it('exports the subscriber list as CSV', async () => {
    const createObjectURL = vi.fn(() => 'blob:newsletter');
    const revokeObjectURL = vi.fn();
    URL.createObjectURL = createObjectURL;
    URL.revokeObjectURL = revokeObjectURL;
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    render(<NewsletterManager />);
    await screen.findByText('ada@example.com');

    fireEvent.click(screen.getByRole('button', { name: /Exporter CSV/i }));

    await waitFor(() => {
      expect(adminFetch).toHaveBeenCalledWith('/api/admin/newsletter?format=csv');
    });
    expect(createObjectURL).toHaveBeenCalled();
    expect(clickSpy).toHaveBeenCalled();
    clickSpy.mockRestore();
  });
});
