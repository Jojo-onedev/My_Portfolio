import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { CartProvider, useCart } from '../../context/CartContext';
import CartButton from './CartButton';
import CartDrawer from './CartDrawer';

const sampleProduct = {
  id: 'react-zero',
  slug: 'react-de-zero',
  title: 'React de zéro',
  price: 15000,
  currency: 'XOF',
  type: 'product',
};

function Harness({ withAddButton = false }) {
  const { addItem } = useCart();
  return (
    <>
      {withAddButton && (
        <button type="button" onClick={() => addItem(sampleProduct)}>
          add
        </button>
      )}
      <CartButton />
      <CartDrawer />
    </>
  );
}

function renderDrawer({ withAddButton = false } = {}) {
  return render(
    <MemoryRouter initialEntries={['/fr/boutique']}>
      <CartProvider>
        <Harness withAddButton={withAddButton} />
      </CartProvider>
    </MemoryRouter>
  );
}

describe('CartDrawer', () => {
  it('opens from the header button and closes on Escape', async () => {
    renderDrawer();

    fireEvent.click(screen.getByRole('button', { name: /Panier|Cart/i }));

    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText(/Votre panier est vide|Your cart is currently empty/i)).toBeInTheDocument();
    expect(document.body.style.overflow).toBe('hidden');

    fireEvent.keyDown(window, { key: 'Escape' });

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(document.body.style.overflow).toBe('');
  });

  it('lists items, links to checkout and removes an item', async () => {
    renderDrawer({ withAddButton: true });

    fireEvent.click(screen.getByRole('button', { name: 'add' }));
    fireEvent.click(screen.getByRole('button', { name: /Panier|Cart/i }));

    expect(await screen.findByText('React de zéro')).toBeInTheDocument();
    const checkoutLink = screen.getByRole('link', { name: /Finaliser la commande|Complete your order/i });
    expect(checkoutLink).toHaveAttribute('href', '/fr/panier?checkout=1');

    fireEvent.click(screen.getByRole('button', { name: /Retirer React de zéro|Remove React de zéro/i }));

    expect(
      await screen.findByText(/Votre panier est vide|Your cart is currently empty/i)
    ).toBeInTheDocument();
  });
});
