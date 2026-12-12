// Emplacement : src/directionGenerale/Navigation/Notification.jsx
// Page partagée par le DG et le SERVICE (même composant, deux routes).
import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Clock,
  CheckCircle2,
  Info,
  CheckCheck,
  Trash2,
  Inbox,
  Loader2,
  RefreshCw,
  Bell,
} from 'lucide-react';
import { useNotifications } from '../../context/NotificationContext.jsx';

const TYPES = {
  WARNING: {
    icon: AlertTriangle,
    box: 'bg-amber-100 text-amber-700',
    row: 'bg-amber-50/60 border-amber-200 border-l-4 border-l-amber-500',
    label: 'À relancer',
  },
  DELAY: {
    icon: Clock,
    box: 'bg-rose-100 text-rose-700',
    row: 'bg-rose-50/60 border-rose-200 border-l-4 border-l-rose-600',
    label: 'Délai dépassé',
  },
  INFO: {
    icon: Info,
    box: 'bg-blue-100 text-blue-700',
    row: 'bg-blue-50/60 border-blue-200 border-l-4 border-l-blue-600',
    label: 'Information',
  },
  SUCCESS: {
    icon: CheckCircle2,
    box: 'bg-emerald-100 text-emerald-700',
    row: 'bg-emerald-50/60 border-emerald-200 border-l-4 border-l-emerald-600',
    label: 'Traité',
  },
};

export default function Notification() {
  const navigate = useNavigate();
  const {
    notifications,
    unreadCount,
    loading,
    refresh,
    markAsRead,
    markAllAsRead,
    deleteNotification,
  } = useNotifications();

  const [filtre, setFiltre] = useState('ALL');

  const liste = useMemo(
    () =>
      (notifications || []).filter((n) => {
        if (filtre === 'ALL') return true;
        if (filtre === 'UNREAD') return !n.is_read;
        return n.type_notification === filtre;
      }),
    [notifications, filtre]
  );

  const ouvrir = (n) => {
    if (!n.is_read) markAsRead(n.id);
    if (n.lien) navigate(n.lien);
  };

  const filtres = [
    ['ALL', 'Toutes'],
    ['UNREAD', 'Non lues'],
    ...Object.entries(TYPES).map(([k, v]) => [k, v.label]),
  ];

  return (
    <div className="w-full bg-slate-50 border border-slate-200 flex flex-col font-sans text-slate-800">
      {/* En-tête */}
      <div className="p-4 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-blue-600 text-white flex items-center justify-center relative">
            <Bell size={18} />
            {unreadCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 bg-rose-600 text-white text-[10px] font-bold min-w-4 h-4 px-1 flex items-center justify-center">
                {unreadCount}
              </span>
            )}
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">Notifications</h2>
            <p className="text-xs text-slate-500">{unreadCount} non lue(s)</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => refresh()}
            className="p-2 text-slate-500 hover:bg-slate-100 cursor-pointer"
            title="Actualiser"
          >
            <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
          </button>
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={markAllAsRead}
              className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <CheckCheck size={14} /> Tout marquer comme lu
            </button>
          )}
        </div>
      </div>

      {/* Filtres */}
      <div className="px-4 py-2.5 bg-slate-100 border-b border-slate-200 flex flex-wrap gap-2 text-xs font-semibold">
        {filtres.map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setFiltre(key)}
            className={`px-3 py-1 cursor-pointer transition ${
              filtre === key
                ? 'bg-blue-600 text-white'
                : 'bg-white text-slate-600 hover:bg-slate-200'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Liste */}
      <div className="p-3 space-y-2">
        {loading && liste.length === 0 && (
          <div className="p-10 flex flex-col items-center text-slate-400 gap-2">
            <Loader2 size={22} className="animate-spin text-blue-600" />
            <span className="text-xs">Chargement…</span>
          </div>
        )}

        {!loading && liste.length === 0 && (
          <div className="p-10 text-center text-slate-400 text-xs">
            <Inbox className="w-8 h-8 mx-auto mb-2 text-slate-300" />
            Aucune notification.
          </div>
        )}

        {liste.map((n) => {
          const cfg = TYPES[n.type_notification] || TYPES.INFO;
          const Icon = cfg.icon;
          return (
            <div
              key={n.id}
              onClick={() => ouvrir(n)}
              className={`border p-3.5 flex items-start justify-between gap-3 cursor-pointer transition ${
                n.is_read
                  ? 'bg-white border-slate-200 border-l-4 border-l-slate-300 opacity-75'
                  : cfg.row
              }`}
            >
              <div className="flex items-start gap-3 min-w-0">
                <div
                  className={`p-2 shrink-0 ${
                    n.is_read ? 'bg-slate-200 text-slate-500' : cfg.box
                  }`}
                >
                  <Icon size={16} />
                </div>
                <div className="min-w-0">
                  <p
                    className={`text-xs ${
                      n.is_read ? 'font-medium text-slate-700' : 'font-bold text-slate-900'
                    }`}
                  >
                    {n.titre}
                  </p>
                  <p className="text-xs text-slate-600 leading-relaxed mt-0.5">{n.message}</p>
                  <span className="text-[11px] text-slate-400 font-medium">{n.time_ago}</span>
                </div>
              </div>

              <button
                type="button"
                title="Supprimer"
                onClick={(e) => {
                  e.stopPropagation();
                  deleteNotification(n.id);
                }}
                className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-slate-100 cursor-pointer shrink-0"
              >
                <Trash2 size={15} />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
