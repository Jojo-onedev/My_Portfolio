import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Testimonials from './Testimonials';

describe('Testimonials carousel', () => {
  beforeEach(() => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    vi.stubGlobal('fetch', vi.fn((url) => {
      const data = String(url).endsWith('/api/testimonials')
        ? {
          testimonials: [
            { id: 'one', name: 'Client One', quote: 'First verified quote' },
            { id: 'two', name: 'Client Two', quote: 'Second verified quote' }
          ]
        }
        : { skills: [] };
      return Promise.resolve({ ok: true, json: () => Promise.resolve(data) });
    }));
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('renders testimonials in the circular carousel and updates focus on click', async () => {
    render(<Testimonials />);

    await screen.findByText(/First verified quote/);
    const carousel = screen.getByLabelText('home.testimonials.carouselLabel');
    const cards = carousel.querySelectorAll('[data-cc-index]');

    expect(cards).toHaveLength(2);
    fireEvent.click(cards[1]);

    await waitFor(() => expect(screen.getByText('Client Two, 2 of 2')).toBeInTheDocument());
  });
});
