import { renderHook, act } from '@testing-library/react';
import { useFetch } from '../hooks/useFetch';

function createDeferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe('useFetch', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  test('aborts previous request and ignores stale response on url change', async () => {
    const deferredA = createDeferred();
    const deferredB = createDeferred();
    const signals = {};

    global.fetch = jest.fn((url, { signal }) => {
      signals[url] = signal;
      if (url === '/api/a') return deferredA.promise;
      if (url === '/api/b') return deferredB.promise;
      return Promise.reject(new Error(`Unexpected url: ${url}`));
    });

    const { result, rerender } = renderHook(({ url }) => useFetch(url), {
      initialProps: { url: '/api/a' },
    });

    expect(global.fetch).toHaveBeenCalledWith(
      '/api/a',
      expect.objectContaining({ signal: expect.any(AbortSignal) })
    );
    expect(signals['/api/a'].aborted).toBe(false);

    rerender({ url: '/api/b' });

    expect(signals['/api/a'].aborted).toBe(true);
    expect(signals['/api/b'].aborted).toBe(false);

    await act(async () => {
      deferredB.resolve({
        ok: true,
        json: async () => ({ source: 'b' }),
      });
    });

    expect(result.current.data).toEqual({ source: 'b' });
    expect(result.current.loading).toBe(false);

    await act(async () => {
      deferredA.resolve({
        ok: true,
        json: async () => ({ source: 'a' }),
      });
    });

    expect(result.current.data).toEqual({ source: 'b' });
  });
});
