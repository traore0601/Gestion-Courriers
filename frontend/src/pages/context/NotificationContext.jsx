// Emplacement : src/context/NotificationContext.jsx
import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
} from 'react';
import {
  fetchNotifications,
  fetchUnreadNotificationsCount,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  deleteNotificationRequest,
} from '../api/apiClient.js';
import { useAuth } from './AuthContext.jsx';

const POLL_MS = 15000; // vérification toutes les 15 secondes

const NotificationContext = createContext(null);

export function NotificationProvider({ children }) {
  const { user } = useAuth();
  const userId = user?.id;

  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState(null);

  const knownIds = useRef(new Set());
  const firstLoad = useRef(true);
  const unreadRef = useRef(0);

  const setUnread = useCallback((value) => {
    unreadRef.current = value;
    setUnreadCount(value);
  }, []);

  const refresh = useCallback(
    async ({ silent = false } = {}) => {
      if (!userId) return;
      if (!silent) setLoading(true);
      try {
        const list = await fetchNotifications();

        // Détection des nouvelles notifications non lues -> toast
        const fresh = list.filter((n) => !n.is_read && !knownIds.current.has(n.id));
        if (!firstLoad.current && fresh.length > 0) {
          setToast(fresh[0]);
        }
        list.forEach((n) => knownIds.current.add(n.id));
        firstLoad.current = false;

        setNotifications(list);
        setUnread(list.filter((n) => !n.is_read).length);
      } catch (e) {
        console.error('Notifications :', e);
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [userId, setUnread]
  );

  // Réinitialisation à chaque changement d'utilisateur (connexion / déconnexion)
  useEffect(() => {
    knownIds.current = new Set();
    firstLoad.current = true;
    setNotifications([]);
    setUnread(0);
    if (userId) refresh();
  }, [userId, refresh, setUnread]);

  // Polling léger : on ne recharge la liste que si le compteur a changé
  useEffect(() => {
    if (!userId) return undefined;

    const tick = async () => {
      if (document.hidden) return;
      try {
        const count = await fetchUnreadNotificationsCount();
        if (count !== unreadRef.current) refresh({ silent: true });
      } catch {
        // Réseau coupé : on réessaiera au prochain cycle
      }
    };

    const onVisible = () => {
      if (!document.hidden) refresh({ silent: true });
    };

    const id = setInterval(tick, POLL_MS);
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onVisible);

    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onVisible);
    };
  }, [userId, refresh]);

  // Fermeture automatique du toast
  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(t);
  }, [toast]);

  const markAsRead = useCallback(
    async (id) => {
      const target = notifications.find((n) => n.id === id);
      if (!target || target.is_read) return;

      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, is_read: true } : n))
      );
      setUnread(Math.max(0, unreadRef.current - 1));

      try {
        await markNotificationAsRead(id);
      } catch {
        refresh({ silent: true });
      }
    },
    [notifications, refresh, setUnread]
  );

  const markAllAsRead = useCallback(async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    setUnread(0);
    try {
      await markAllNotificationsAsRead();
    } catch {
      refresh({ silent: true });
    }
  }, [refresh, setUnread]);

  const deleteNotification = useCallback(
    async (id) => {
      const target = notifications.find((n) => n.id === id);
      setNotifications((prev) => prev.filter((n) => n.id !== id));
      if (target && !target.is_read) {
        setUnread(Math.max(0, unreadRef.current - 1));
      }
      try {
        await deleteNotificationRequest(id);
      } catch {
        refresh({ silent: true });
      }
    },
    [notifications, refresh, setUnread]
  );

  return (
    <NotificationContext.Provider
      value={{
        notifications,
        unreadCount,
        loading,
        refresh,
        markAsRead,
        markAllAsRead,
        deleteNotification,
      }}
    >
      {children}

      {toast && (
        <div className="fixed top-4 right-4 z-[100] w-80 bg-white border border-slate-200 border-l-4 border-l-blue-600 shadow-xl p-3.5 text-xs font-sans">
          <div className="flex items-start justify-between gap-2">
            <p className="font-bold text-slate-900">{toast.titre}</p>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="text-slate-400 hover:text-slate-700 cursor-pointer"
              aria-label="Fermer"
            >
              ✕
            </button>
          </div>
          <p className="text-slate-600 mt-1 leading-relaxed">{toast.message}</p>
        </div>
      )}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const ctx = useContext(NotificationContext);
  if (!ctx) {
    throw new Error('useNotifications doit être utilisé dans <NotificationProvider>');
  }
  return ctx;
}
