import { render, screen, waitFor } from '@testing-library/react';
import App from '../App';
import { ThemeProvider } from '../context/ThemeContext';

describe('App', () => {
  beforeEach(() => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => [],
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('renders Hermanos Jota brand header', async () => {
    render(
      <ThemeProvider>
        <App />
      </ThemeProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Hermanos Jota')).toBeInTheDocument();
    });
  });
});
