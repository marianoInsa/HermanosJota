import { renderHook, act } from '@testing-library/react';
import { useMediaQuery } from '../hooks/useMediaQuery';

describe('useMediaQuery', () => {
  const originalMatchMedia = window.matchMedia;

  afterEach(() => {
    window.matchMedia = originalMatchMedia;
    jest.restoreAllMocks();
  });

  test('reads initial match state and updates when change event fires', () => {
    let matches = false;
    const listeners = new Set();

    const addEventListener = jest.fn((event, cb) => {
      if (event === 'change') listeners.add(cb);
    });
    const removeEventListener = jest.fn((event, cb) => {
      if (event === 'change') listeners.delete(cb);
    });

    window.matchMedia = jest.fn().mockImplementation((query) => ({
      get matches() {
        return matches;
      },
      media: query,
      addEventListener,
      removeEventListener,
    }));

    const { result, unmount } = renderHook(() => useMediaQuery('(max-width: 768px)'));

    expect(result.current).toBe(false);
    expect(addEventListener).toHaveBeenCalledWith('change', expect.any(Function));

    act(() => {
      matches = true;
      listeners.forEach((cb) => cb({ matches: true }));
    });

    expect(result.current).toBe(true);

    unmount();
    expect(removeEventListener).toHaveBeenCalledWith('change', expect.any(Function));
  });
});
