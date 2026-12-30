import { render, screen } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { beforeAll, describe, expect, it, vi } from 'vitest';

vi.unmock('react-i18next');
vi.unmock('../../i18n');

import i18n from '../../i18n';
import NovuMockup from './NovuMockup';
import { NOVU_MOCKUP_PIECES } from './novuMockupPieces';

describe('NovuMockup', () => {
  beforeAll(async () => {
    await i18n.changeLanguage('fr');
  });

  it('renders the dashboard window, cards and floating accents', () => {
    const { container } = render(
      <I18nextProvider i18n={i18n}>
        <NovuMockup staticMode />
      </I18nextProvider>
    );

    const root = container.querySelector('.nv-mockup.is-static');
    expect(root).toBeInTheDocument();
    expect(root.querySelectorAll('[data-piece]')).toHaveLength(NOVU_MOCKUP_PIECES.length);
    NOVU_MOCKUP_PIECES.forEach((piece) => {
      expect(root.querySelector(`[data-piece="${piece.id}"]`)).toBeInTheDocument();
    });

    expect(screen.getByText('Chiffre d’affaires')).toBeInTheDocument();
    expect(screen.getByText('Dernières commandes')).toBeInTheDocument();
    expect(screen.getByText('Solution en ligne')).toBeInTheDocument();
    expect(screen.getByText('Diagnostic en cours')).toBeInTheDocument();
    expect(root.querySelectorAll('.nv-mk-bar')).toHaveLength(12);
  });
});
