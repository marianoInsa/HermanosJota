import { useState, useCallback, useEffect, useRef } from "react";

const useToast = () => {
  const [toasts, setToasts] = useState([]);
  const timersRef = useRef(new Map());

  useEffect(() => () => {
    timersRef.current.forEach(clearTimeout);
    timersRef.current.clear();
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

    const timerId = setTimeout(() => {
      timersRef.current.delete(id);
      setToasts(prev => prev.filter(t => t.id !== id));
    }, duration);
    timersRef.current.set(id, timerId);
  }, []);

  const removeToast = useCallback((id) => {
    const existingTimer = timersRef.current.get(id);
    if (existingTimer) {
      clearTimeout(existingTimer);
      timersRef.current.delete(id);
    }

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
    removeToast
  };
};

export default useToast;