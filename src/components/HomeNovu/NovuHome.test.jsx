import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import { I18nextProvider } from 'react-i18next';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

vi.unmock('react-i18next');
vi.unmock('../../i18n');

import i18n from '../../i18n';
import { ThemeProvider } from '../../context/ThemeContext';
import { CartProvider } from '../../context/CartContext';
import NovuHome from './NovuHome';

function mockApi() {
  vi.stubGlobal('fetch', vi.fn(async (url) => {
    const target = String(url);
    let data = {};
    if (target.endsWith('/api/projects')) {
      data = {
        projects: [
          { id: 'p1', title: 'Projet Alpha', category: 'web' },
          { id: 'p2', title: 'Projet Beta', category: 'web' },
        ],
      };
    } else if (target.endsWith('/api/testimonials')) {
      data = { testimonials: [{ id: 't1', name: 'Client Un', quote: 'Citation vérifiée' }] };
    } else if (target.endsWith('/api/about')) {
      data = {
        settings: {
          about_title: 'Titre sur mesure',
          about_description: 'Description sur mesure',
        },
      };
    } else if (target.endsWith('/api/settings')) {
      data = { settings: {} };
    } else if (target.endsWith('/api/contact')) {
      data = { ok: true, turnstileSiteKey: '' };
    }
    return { ok: true, json: async () => data };
  }));
}

function renderNovuHome() {
  return render(
    <HelmetProvider>
      <I18nextProvider i18n={i18n}>
        <ThemeProvider>
          <CartProvider>
            <MemoryRouter initialEntries={['/fr']}>
              <Routes>
                <Route path="/:lang" element={<NovuHome />} />
              </Routes>
            </MemoryRouter>
          </CartProvider>
        </ThemeProvider>
      </I18nextProvider>
    </HelmetProvider>
  );
}

describe('NovuHome', () => {
  beforeAll(async () => {
    await i18n.changeLanguage('fr');
  });

  beforeEach(() => {
    mockApi();
  });

  it('renders the Novu hero, story panels, dynamic sections and a single contact anchor', async () => {
    renderNovuHome();

    expect(screen.getByRole('heading', { level: 1, name: /Jonathan Bationo/i })).toBeInTheDocument();
    expect(screen.getAllByText(/PROBLÈMES MÉTIER/i).length).toBeGreaterThan(0);
    expect(screen.getByText('COMPRENDRE')).toBeInTheDocument();
    expect(screen.getByText('CONCEVOIR')).toBeInTheDocument();
    expect(screen.getByText('LIVRER')).toBeInTheDocument();

    expect((await screen.findAllByText('Projet Alpha')).length).toBeGreaterThan(0);
    expect((await screen.findAllByText('Citation vérifiée')).length).toBeGreaterThan(0);
    expect((await screen.findAllByText('Titre sur mesure')).length).toBeGreaterThan(0);

    const mockup = document.querySelector('.nv-mockup');
    expect(mockup).toBeInTheDocument();
    expect(mockup.querySelectorAll('[data-piece]').length).toBe(10);
    expect(screen.getByText('Vue d’ensemble', { selector: '.nv-mk-title' })).toBeInTheDocument();

    expect(document.querySelectorAll('#contact')).toHaveLength(1);
    expect(screen.getByLabelText(/Votre nom|Your name/i)).toBeInTheDocument();
    await waitFor(() => expect(global.fetch).toHaveBeenCalled());
  });
});
