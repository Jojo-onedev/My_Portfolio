import { render, screen, waitFor } from '@testing-library/react';
import { HelmetProvider } from 'react-helmet-async';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import SearchPage from './SearchPage';

const originalFetch = global.fetch;

function renderSearch(initialEntry = '/fr/recherche?q=react') {
  return render(
    <HelmetProvider>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route path="/:lang/recherche" element={<SearchPage />} />
        </Routes>
      </MemoryRouter>
    </HelmetProvider>
  );
}

describe('SearchPage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    global.fetch = originalFetch;
  });

  it('shows a prompt before any query is entered', () => {
    global.fetch = vi.fn();
    renderSearch('/fr/recherche');
    expect(screen.getByText(/Saisissez au moins 2 caractères/i)).toBeInTheDocument();
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('fetches and displays results for the query in the URL', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        query: 'react',
        lang: 'fr',
        total: 2,
        results: [
          {
            type: 'service',
            title: 'Application web React',
            description: 'Une application sur mesure.',
            url: '/fr/services/application-metier',
          },
          {
            type: 'product',
            title: 'React de zéro',
            description: 'Apprendre React par la pratique.',
            url: '/fr/boutique/react-de-zero',
            price: 15000,
            currency: 'XOF',
          },
        ],
      }),
    });

    renderSearch('/fr/recherche?q=react');

    expect(await screen.findByText('React de zéro')).toBeInTheDocument();
    expect(screen.getByText('Application web React')).toBeInTheDocument();
    expect(screen.getByText(/2 résultats pour « react »/i)).toBeInTheDocument();
    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining('/api/search?q=react&lang=fr'),
      expect.objectContaining({ headers: { accept: 'application/json' } })
    );
    expect(screen.getByRole('link', { name: /React de zéro/i })).toHaveAttribute(
      'href',
      '/fr/boutique/react-de-zero'
    );
  });

  it('shows an error state when the API fails', async () => {
    global.fetch = vi.fn().mockRejectedValue(new Error('offline'));
    renderSearch('/fr/recherche?q=react');

    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(/Recherche a échoué/i), {
      timeout: 3000,
    });
  });
});
