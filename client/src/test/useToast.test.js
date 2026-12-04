import { renderHook, act } from '@testing-library/react';
import useToast from '../hooks/useToast';

describe('useToast', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  test('each toast keeps its own timer without resetting previous timers', () => {
    const { result } = renderHook(() => useToast());

    act(() => {
      result.current.showToast('Toast 1', 'success', 4000);
    });
    expect(result.current.toasts).toHaveLength(1);

    act(() => {
      jest.advanceTimersByTime(2000);
    });

    act(() => {
      result.current.showToast('Toast 2', 'info', 4000);
    });
    expect(result.current.toasts).toHaveLength(2);

    act(() => {
      jest.advanceTimersByTime(2000);
    });

    expect(result.current.toasts).toHaveLength(1);
    expect(result.current.toasts[0].message).toBe('Toast 2');

    act(() => {
      jest.advanceTimersByTime(2000);
    });

    expect(result.current.toasts).toHaveLength(0);
  });

  test('clears all pending timers on unmount without warnings', () => {
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});

    const { result, unmount } = renderHook(() => useToast());

    act(() => {
      result.current.showToast('Toast unmount', 'success', 4000);
    });

    expect(jest.getTimerCount()).toBe(1);

    unmount();

    expect(jest.getTimerCount()).toBe(0);

    act(() => {
      jest.advanceTimersByTime(5000);
    });

    expect(errorSpy).not.toHaveBeenCalled();
    expect(warnSpy).not.toHaveBeenCalled();

    errorSpy.mockRestore();
    warnSpy.mockRestore();
  });
});
