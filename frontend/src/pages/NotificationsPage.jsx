// Emplacement : src/NotificationsPage.jsx (page de la secrétaire)
import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Clock,
  CheckCircle2,
  Info,
  Check,
  Trash2,
  Inbox,
  Search,
  Loader2,
  Send
} from 'lucide-react';
import { useNotifications } from './context/NotificationContext.jsx';

// Configuration adaptée au suivi des courriers saisis et transmis par la secrétaire
const NOTIFICATION_TYPES = {
  WARNING: {
    icon: AlertTriangle,
    bgColor: 'bg-amber-50/75',
    borderColor: 'border-amber-200 border-l-4 border-l-amber-500',
    titleColor: 'text-amber-950',
    textColor: 'text-amber-800',
    iconClass: 'bg-amber-100 text-amber-700',
    badgeClass: 'bg-white text-amber-800 border-amber-200',
    badge: 'À relancer'
  },
  DELAY: {
    icon: Clock,
    bgColor: 'bg-rose-50/75',
    borderColor: 'border-rose-200 border-l-4 border-l-rose-600',
    titleColor: 'text-rose-950',
    textColor: 'text-rose-800',
    iconClass: 'bg-rose-100 text-rose-700',
    badgeClass: 'bg-white text-rose-800 border-rose-200',
    badge: 'Délai dépassé'
  },
  INFO: {
    icon: Info,
    bgColor: 'bg-blue-50/75',
    borderColor: 'border-blue-200 border-l-4 border-l-blue-600',
    titleColor: 'text-blue-950',
    textColor: 'text-blue-800',
    iconClass: 'bg-blue-100 text-blue-700',
    badgeClass: 'bg-white text-blue-800 border-blue-200',
    badge: 'Retour / Réception'
  },
  SUCCESS: {
    icon: CheckCircle2,
    bgColor: 'bg-emerald-50/75',
    borderColor: 'border-emerald-200 border-l-4 border-l-emerald-600',
    titleColor: 'text-emerald-950',
    textColor: 'text-emerald-800',
    iconClass: 'bg-emerald-100 text-emerald-700',
    badgeClass: 'bg-white text-emerald-800 border-emerald-200',
    badge: 'Traité / Validé'
  }
};

function Notifications() {
  const navigate = useNavigate();
  const {
    notifications,
    unreadCount,
    loading,
    markAsRead,
    markAllAsRead,
    deleteNotification
  } = useNotifications();

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const filteredNotifications = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return (notifications || []).filter((item) => {
      const matchesSearch =
        !q ||
        (item.titre && item.titre.toLowerCase().includes(q)) ||
        (item.message && item.message.toLowerCase().includes(q));

      if (!matchesSearch) return false;
      if (statusFilter === 'ALL') return true;
      if (statusFilter === 'UNREAD') return !item.is_read;
      return item.type_notification === statusFilter;
    });
  }, [notifications, searchTerm, statusFilter]);

  const ouvrirNotification = (item) => {
    if (!item.is_read) markAsRead(item.id);
    if (item.lien) navigate(item.lien);
  };

  return (
    <div className="w-full space-y-5 font-sans text-slate-800">
      {/* En-tête orienté Secrétariat & Suivi des transmissions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-5 rounded-none border border-slate-200 shadow-2xs">
        <div className="flex items-start gap-3.5">
          <div className="w-10 h-10 bg-blue-600 text-white rounded-none flex items-center justify-center shrink-0 mt-0.5 shadow-2xs">
            <Send className="w-4 h-4" />
          </div>
          <div>
            <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-blue-700 block">
              Secrétariat • Suivi des Courriers Transmis
            </span>
            <div className="flex items-center gap-3 mt-0.5 flex-wrap">
              <h1 className="text-xl font-bold text-slate-900 tracking-tight">
                Notifications de suivi
              </h1>
              {unreadCount > 0 && (
                <span className="px-2.5 py-0.5 bg-blue-600 text-white text-xs font-semibold rounded-none">
                  {unreadCount} non lue{unreadCount > 1 ? 's' : ''}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Réceptions, retours des destinataires, délais de traitement et validations sur vos courriers enregistrés.
            </p>
          </div>
        </div>

        {unreadCount > 0 && (
          <button
            type="button"
            onClick={markAllAsRead}
            className="self-start sm:self-auto px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-none flex items-center gap-1.5 shadow-2xs transition cursor-pointer"
          >
            <Check className="w-3.5 h-3.5 text-white" />
            <span>Tout marquer comme lu</span>
          </button>
        )}
      </div>

      {/* Barre de recherche et filtres */}
      <div className="flex flex-col md:flex-row items-center justify-between gap-3 bg-white p-3.5 rounded-none border border-slate-200 shadow-2xs">
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Rechercher un courrier, service ou retour..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 focus:bg-white border border-slate-200 rounded-none focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 text-slate-800 placeholder-slate-400 transition"
          />
        </div>

        <div className="flex items-center gap-1.5 w-full md:w-auto overflow-x-auto pb-1 md:pb-0">
          <button
            type="button"
            onClick={() => setStatusFilter('ALL')}
            className={`px-3 py-1.5 rounded-none text-xs font-semibold shrink-0 transition cursor-pointer ${
              statusFilter === 'ALL'
                ? 'bg-blue-600 text-white shadow-2xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Toutes
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('UNREAD')}
            className={`px-3 py-1.5 rounded-none text-xs font-semibold shrink-0 transition cursor-pointer ${
              statusFilter === 'UNREAD'
                ? 'bg-blue-600 text-white shadow-2xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Non lues
          </button>
          {Object.keys(NOTIFICATION_TYPES).map((typeKey) => (
            <button
              type="button"
              key={typeKey}
              onClick={() => setStatusFilter(typeKey)}
              className={`px-3 py-1.5 rounded-none text-xs font-semibold shrink-0 transition cursor-pointer ${
                statusFilter === typeKey
                  ? 'bg-blue-600 text-white shadow-2xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {NOTIFICATION_TYPES[typeKey].badge}
            </button>
          ))}
        </div>
      </div>

      {/* Liste des notifications */}
      {loading && filteredNotifications.length === 0 ? (
        <div className="bg-white rounded-none border border-slate-200 p-10 flex flex-col items-center justify-center text-slate-400 gap-2">
          <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
          <p className="text-xs font-medium">Chargement du suivi des transmissions…</p>
        </div>
      ) : filteredNotifications.length === 0 ? (
        <div className="bg-white rounded-none border border-dashed border-slate-300 p-10 text-center text-slate-400 space-y-2">
          <Inbox className="w-8 h-8 mx-auto text-slate-300" />
          <p className="text-xs font-medium text-slate-500">
            Aucune notification de suivi pour le moment.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredNotifications.map((item) => {
            const config = NOTIFICATION_TYPES[item.type_notification] || NOTIFICATION_TYPES.INFO;
            const Icon = config.icon;

            return (
              <div
                key={item.id}
                onClick={() => ouvrirNotification(item)}
                className={`border ${config.borderColor} p-4 rounded-none transition-all flex items-start justify-between gap-4 shadow-2xs cursor-pointer ${
                  item.is_read
                    ? 'bg-slate-50/80 border-slate-200 border-l-4 border-l-slate-300 opacity-80'
                    : config.bgColor
                }`}
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <div
                    className={`p-2 rounded-none shrink-0 mt-0.5 ${
                      item.is_read ? 'bg-slate-200/70 text-slate-500' : config.iconClass
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>

                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p
                        className={`text-xs font-bold ${
                          item.is_read ? 'text-slate-700' : config.titleColor
                        }`}
                      >
                        {item.titre}
                      </p>
                      {!item.is_read && (
                        <span
                          className={`text-[10px] px-2 py-0.5 rounded-none font-semibold border ${config.badgeClass}`}
                        >
                          {config.badge}
                        </span>
                      )}
                    </div>

                    <p
                      className={`text-xs leading-relaxed ${
                        item.is_read ? 'text-slate-500' : config.textColor
                      }`}
                    >
                      {item.message}
                    </p>

                    <span className="text-[11px] text-slate-400 block font-medium pt-0.5">
                      {item.time_ago}
                    </span>
                  </div>
                </div>

                {/* Actions individuelles */}
                <div className="flex items-center gap-1.5 shrink-0">
                  {!item.is_read && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        markAsRead(item.id);
                      }}
                      title="Marquer comme lu"
                      className="p-2 bg-white hover:bg-blue-50 text-slate-600 hover:text-blue-600 border border-slate-200 rounded-none transition cursor-pointer"
                    >
                      <Check className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteNotification(item.id);
                    }}
                    title="Supprimer"
                    className="p-2 bg-white hover:bg-rose-50 text-slate-400 hover:text-rose-600 border border-slate-200 rounded-none transition cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default Notifications;
