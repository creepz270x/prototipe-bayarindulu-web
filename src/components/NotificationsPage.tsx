import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ChevronLeft, Bell, CheckCircle2, Trash2, Info, Users, CreditCard } from 'lucide-react';
import { useNotifications } from '../hooks/useNotifications';

interface NotificationsPageProps {
  onBack: () => void;
}

export default function NotificationsPage({ onBack }: NotificationsPageProps) {
  const { notifications, markAsRead, markAllAsRead, deleteNotification, deleteAllNotifications } = useNotifications();

  const formatTime = (isoString: string) => {
    const date = new Date(isoString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.round(diffMs / 60000);
    const diffHours = Math.round(diffMins / 60);
    const diffDays = Math.round(diffHours / 24);

    if (diffMins < 60) {
      return `${diffMins} menit lalu`;
    } else if (diffHours < 24) {
      return `${diffHours} jam lalu`;
    } else if (diffDays === 1) {
      return 'Kemarin';
    } else {
      return date.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
    }
  };

  const getIcon = (type: string) => {
    switch (type) {
      case 'project_join':
        return <Users size={16} className="text-blue-500" />;
      case 'activity_created':
        return <Info size={16} className="text-emerald-500" />;
      case 'debt_settled':
        return <CheckCircle2 size={16} className="text-emerald-600" />;
      case 'payment_proof':
        return <CreditCard size={16} className="text-orange-500" />;
      default:
        return <Bell size={16} className="text-slate-400" />;
    }
  };

  return (
    <div className="max-w-2xl mx-auto min-h-screen flex flex-col bg-slate-50">
      <header className="sticky top-0 bg-white z-20 px-5 py-4 flex items-center justify-between border-b border-slate-100 shadow-xs">
        <div className="flex items-center gap-3">
          <button 
            onClick={onBack}
            className="w-10 h-10 flex items-center justify-center bg-slate-50 text-slate-500 rounded-full hover:bg-slate-100 transition-colors"
          >
            <ChevronLeft size={20} strokeWidth={2.5} />
          </button>
          <h1 className="text-lg font-black text-slate-900 tracking-tight">Notifikasi</h1>
        </div>
        {notifications.length > 0 && (
          <div className="flex gap-2">
            <button 
              onClick={markAllAsRead}
              className="px-3 py-1.5 bg-emerald-50 text-emerald-600 rounded-lg text-[10px] font-bold uppercase tracking-wider hover:bg-emerald-100 transition-colors"
            >
              Baca Semua
            </button>
            <button 
              onClick={deleteAllNotifications}
              className="w-8 h-8 flex items-center justify-center bg-red-50 text-red-500 rounded-lg hover:bg-red-100 transition-colors"
            >
              <Trash2 size={14} />
            </button>
          </div>
        )}
      </header>

      <div className="flex-1 p-4 space-y-3">
        <AnimatePresence>
          {notifications.length === 0 ? (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="py-20 flex flex-col items-center justify-center text-center"
            >
              <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mb-4 text-slate-300">
                <Bell size={28} />
              </div>
              <h3 className="text-slate-900 font-bold mb-1">Belum ada notifikasi</h3>
              <p className="text-slate-400 text-sm">Notifikasi baru akan muncul di sini</p>
            </motion.div>
          ) : (
            notifications.map((notif) => (
              <motion.div
                key={notif.id}
                layout
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
                onClick={() => {
                  if (!notif.isRead) markAsRead(notif.id);
                }}
                className={`flex gap-4 p-4 rounded-2xl border transition-all cursor-pointer ${
                  notif.isRead 
                    ? 'bg-white border-slate-100 shadow-xs' 
                    : 'bg-emerald-50/30 border-emerald-100 shadow-sm'
                }`}
              >
                <div className={`w-10 h-10 shrink-0 rounded-full flex items-center justify-center ${
                  notif.isRead ? 'bg-slate-100' : 'bg-white shadow-sm'
                }`}>
                  {getIcon(notif.type)}
                </div>
                
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2 mb-1">
                    <h4 className={`text-sm font-bold truncate ${notif.isRead ? 'text-slate-700' : 'text-slate-900'}`}>
                      {notif.title}
                    </h4>
                    <span className="text-[10px] font-medium text-slate-400 whitespace-nowrap">
                      {formatTime(notif.createdAt)}
                    </span>
                  </div>
                  <p className={`text-xs leading-relaxed ${notif.isRead ? 'text-slate-500' : 'text-slate-600 font-medium'}`}>
                    {notif.message}
                  </p>
                  
                  {(notif.projectTitle || notif.activityTitle) && (
                    <div className="mt-2 flex items-center gap-1.5 flex-wrap">
                      {notif.projectTitle && (
                        <span className="px-2 py-1 bg-slate-100 text-slate-500 rounded-md text-[9px] font-bold uppercase tracking-wider">
                          Project: {notif.projectTitle}
                        </span>
                      )}
                      {notif.activityTitle && (
                        <span className="px-2 py-1 bg-emerald-50 text-emerald-600 rounded-md text-[9px] font-bold uppercase tracking-wider">
                          Giat: {notif.activityTitle}
                        </span>
                      )}
                    </div>
                  )}
                </div>
                
                <div className="shrink-0 flex items-start pt-1">
                  {!notif.isRead && (
                    <div className="w-2 h-2 bg-emerald-500 rounded-full mr-2"></div>
                  )}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteNotification(notif.id);
                    }}
                    className="p-1.5 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </motion.div>
            ))
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
