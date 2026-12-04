import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ThemeProvider, useTheme } from '../context/ThemeContext';
import ModalLogin from '../components/ModalLogin';
import Carousel from '../components/Carousel';
import ToastContainer from '../components/ToastContainer';

function ThemeProbe() {
  const { theme, toggleTheme } = useTheme();
  return (
    <button type="button" onClick={toggleTheme}>
      {theme}
    </button>
  );
}

describe('Modern Web Guidance validations', () => {
  beforeEach(() => {
    localStorage.clear();
    document.head.innerHTML = '<meta name="color-scheme" content="light dark" />';
  });

  test('ThemeContext syncs <meta name="color-scheme"> and reverts to light dark', () => {
    window.matchMedia = jest.fn().mockImplementation((query) => ({
      matches: false,
      media: query,
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
    }));

    render(
      <ThemeProvider>
        <ThemeProbe />
      </ThemeProvider>
    );

    const meta = document.querySelector('meta[name="color-scheme"]');
    expect(meta.getAttribute('content')).toBe('light dark');

    fireEvent.click(screen.getByRole('button', { name: 'light' }));
    expect(meta.getAttribute('content')).toBe('dark');
    expect(localStorage.getItem('color-scheme')).toBe('dark');

    fireEvent.click(screen.getByRole('button', { name: 'dark' }));
    expect(meta.getAttribute('content')).toBe('light dark');
    expect(localStorage.getItem('color-scheme')).toBeNull();
  });

  test('ModalLogin renders native <dialog> with labels and autocomplete', () => {
    const { container } = render(<ModalLogin show={true} onClose={jest.fn()} />);
    const dialog = container.querySelector('dialog');
    expect(dialog).toBeInTheDocument();

    const emailInput = screen.getByLabelText(/email/i);
    const passwordInput = screen.getByLabelText('Contraseña');
    expect(emailInput).toHaveAttribute('autocomplete', 'username');
    expect(passwordInput).toHaveAttribute('autocomplete', 'current-password');
  });

  test('Carousel exposes accessible region, slide controls, and pause button', () => {
    render(
      <MemoryRouter>
        <Carousel />
      </MemoryRouter>
    );

    const carousel = screen.getByRole('region', { name: /destacados/i });
    expect(carousel).toHaveAttribute('aria-roledescription', 'carousel');
    expect(screen.getByRole('button', { name: /diapositiva anterior/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /siguiente diapositiva/i })).toBeInTheDocument();

    const pauseBtn = screen.getByRole('button', { name: /pausar presentación|reanudar presentación/i });
    expect(pauseBtn).toBeInTheDocument();
  });

  test('ToastContainer exposes notifications region and polite live region', () => {
    const { container } = render(
      <ToastContainer
        toasts={[{ id: 1, message: 'Producto agregado', type: 'success', isClosing: false }]}
        removeToast={jest.fn()}
      />
    );

    expect(screen.getByRole('region', { name: 'Notificaciones' })).toBeInTheDocument();
    const liveRegion = container.querySelector('[aria-live="polite"]');
    expect(liveRegion).toBeInTheDocument();
    expect(liveRegion).toHaveTextContent('Producto agregado');
  });
});
