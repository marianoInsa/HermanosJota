import { useState, useCallback, useEffect, useRef } from "react";

const useToast = () => {
  const [toasts, setToasts] = useState([]);
  const timersRef = useRef(new Map());
  const toastMetaRef = useRef(new Map());

  useEffect(() => () => {
    timersRef.current.forEach(clearTimeout);
    timersRef.current.clear();
    toastMetaRef.current.clear();
  }, []);

  const scheduleAutoRemove = useCallback((id, delay) => {
    const timerId = setTimeout(() => {
      timersRef.current.delete(id);
      toastMetaRef.current.delete(id);
      setToasts(prev => prev.filter(t => t.id !== id));
    }, delay);
    timersRef.current.set(id, timerId);
  }, []);

  const showToast = useCallback((message, type = "success", duration = 4000) => {
    const id = Date.now() + Math.random();
    const newToast = { 
      id, 
      message, 
      type, 
      duration,
      isClosing: false 
    };
    
    setToasts(prevToasts => [...prevToasts, newToast]);
    toastMetaRef.current.set(id, {
      startedAt: Date.now(),
      remaining: duration,
      paused: false
    });
    scheduleAutoRemove(id, duration);
  }, [scheduleAutoRemove]);

  const pauseToast = useCallback((id) => {
    const existingTimer = timersRef.current.get(id);
    const meta = toastMetaRef.current.get(id);
    if (!existingTimer || !meta || meta.paused) return;

    clearTimeout(existingTimer);
    timersRef.current.delete(id);
    meta.remaining = Math.max(0, meta.remaining - (Date.now() - meta.startedAt));
    meta.paused = true;
  }, []);

  const resumeToast = useCallback((id) => {
    const meta = toastMetaRef.current.get(id);
    if (!meta || !meta.paused) return;

    meta.paused = false;
    meta.startedAt = Date.now();
    scheduleAutoRemove(id, meta.remaining);
  }, [scheduleAutoRemove]);

  const removeToast = useCallback((id) => {
    const existingTimer = timersRef.current.get(id);
    if (existingTimer) {
      clearTimeout(existingTimer);
      timersRef.current.delete(id);
    }
    toastMetaRef.current.delete(id);

    setToasts(prev => prev.map(toast => 
      toast.id === id ? { ...toast, isClosing: true } : toast
    ));
    
    const exitKey = `exit-${id}`;
    const exitTimer = setTimeout(() => {
      timersRef.current.delete(exitKey);
      setToasts(prev => prev.filter(toast => toast.id !== id));
    }, 300);
    timersRef.current.set(exitKey, exitTimer);
  }, []);

  return {
    toasts,
    showToast,
    removeToast,
    pauseToast,
    resumeToast
  };
};

export default useToast;