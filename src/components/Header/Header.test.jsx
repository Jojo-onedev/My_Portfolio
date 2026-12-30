import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { I18nextProvider } from 'react-i18next';
import { beforeAll, describe, expect, it, vi } from 'vitest';

vi.unmock('react-i18next');
vi.unmock('../../i18n');

import i18n from '../../i18n';
import { ThemeProvider } from '../../context/ThemeContext';
import { CartProvider } from '../../context/CartContext';
import Header from './Header';

describe('Header Novu', () => {
  beforeAll(async () => {
    await i18n.changeLanguage('fr');
  });

  it('opens the full-screen menu and closes it with Escape', async () => {
    render(
      <I18nextProvider i18n={i18n}>
        <ThemeProvider>
          <CartProvider>
            <MemoryRouter initialEntries={['/fr']}>
              <Routes>
                <Route path="/:lang" element={<Header />} />
              </Routes>
            </MemoryRouter>
          </CartProvider>
        </ThemeProvider>
      </I18nextProvider>
    );

    const toggle = screen.getByRole('button', { name: /ouvrir le menu/i });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');

    fireEvent.click(toggle);

    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(document.body).toHaveClass('nv-menu-open');
    const menu = document.getElementById('nv-menu');
    expect(menu.querySelector('a[href="/fr/projects"]')).toBeInTheDocument();
    expect(menu.querySelector('a[href="/fr/news"]')).toBeNull();

    fireEvent.keyDown(window, { key: 'Escape' });

    await waitFor(() => expect(toggle).toHaveAttribute('aria-expanded', 'false'));
    expect(document.body).not.toHaveClass('nv-menu-open');
  });
});
