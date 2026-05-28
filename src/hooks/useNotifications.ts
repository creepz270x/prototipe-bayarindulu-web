import { useState, useEffect } from 'react';
import { NotificationModel } from '../types';
import { useAuth } from '../lib/AuthContext';

const STORAGE_KEY_NOTIFICATIONS = 'bayarindulu_notifications';

export function useNotifications() {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState<NotificationModel[]>([]);

  useEffect(() => {
    if (!user) {
      setNotifications([]);
      return;
    }

    const loadNotifications = () => {
      try {
        const stored = localStorage.getItem(STORAGE_KEY_NOTIFICATIONS);
        if (stored) {
          const allNotifs: NotificationModel[] = JSON.parse(stored);
          const userNotifs = allNotifs.filter(n => n.userId === user.uid);
          // Sort by newest first
          userNotifs.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
          setNotifications(userNotifs);
        }
      } catch (e) {
        console.error('Failed to load notifications', e);
      }
    };

    loadNotifications();

    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY_NOTIFICATIONS) {
        loadNotifications();
      }
    };

    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, [user]);

  const addNotification = (notifData: Omit<NotificationModel, 'id' | 'createdAt' | 'isRead'>) => {
    const allNotifsStr = localStorage.getItem(STORAGE_KEY_NOTIFICATIONS);
    const allNotifs: NotificationModel[] = allNotifsStr ? JSON.parse(allNotifsStr) : [];
    
    const newNotif: NotificationModel = {
      ...notifData,
      id: Math.random().toString(36).substring(2, 9),
      createdAt: new Date().toISOString(),
      isRead: false
    };

    allNotifs.push(newNotif);
    localStorage.setItem(STORAGE_KEY_NOTIFICATIONS, JSON.stringify(allNotifs));
    window.dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEY_NOTIFICATIONS }));
  };

  const markAsRead = (id: string) => {
    if (!user) return;
    const allNotifsStr = localStorage.getItem(STORAGE_KEY_NOTIFICATIONS);
    if (!allNotifsStr) return;
    
    const allNotifs: NotificationModel[] = JSON.parse(allNotifsStr);
    const index = allNotifs.findIndex(n => n.id === id);
    if (index >= 0) {
      allNotifs[index].isRead = true;
      localStorage.setItem(STORAGE_KEY_NOTIFICATIONS, JSON.stringify(allNotifs));
      window.dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEY_NOTIFICATIONS }));
    }
  };

  const markAllAsRead = () => {
    if (!user) return;
    const allNotifsStr = localStorage.getItem(STORAGE_KEY_NOTIFICATIONS);
    if (!allNotifsStr) return;

    const allNotifs: NotificationModel[] = JSON.parse(allNotifsStr);
    let changed = false;
    allNotifs.forEach(n => {
      if (n.userId === user.uid && !n.isRead) {
        n.isRead = true;
        changed = true;
      }
    });

    if (changed) {
      localStorage.setItem(STORAGE_KEY_NOTIFICATIONS, JSON.stringify(allNotifs));
      window.dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEY_NOTIFICATIONS }));
    }
  };

  const deleteNotification = (id: string) => {
    if (!user) return;
    const allNotifsStr = localStorage.getItem(STORAGE_KEY_NOTIFICATIONS);
    if (!allNotifsStr) return;
    
    const allNotifs: NotificationModel[] = JSON.parse(allNotifsStr);
    const newNotifs = allNotifs.filter(n => n.id !== id);
    localStorage.setItem(STORAGE_KEY_NOTIFICATIONS, JSON.stringify(newNotifs));
    window.dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEY_NOTIFICATIONS }));
  };

  const deleteAllNotifications = () => {
    if (!user) return;
    const allNotifsStr = localStorage.getItem(STORAGE_KEY_NOTIFICATIONS);
    if (!allNotifsStr) return;

    const allNotifs: NotificationModel[] = JSON.parse(allNotifsStr);
    const newNotifs = allNotifs.filter(n => n.userId !== user.uid);
    localStorage.setItem(STORAGE_KEY_NOTIFICATIONS, JSON.stringify(newNotifs));
    window.dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEY_NOTIFICATIONS }));
  };

  const unreadCount = notifications.filter(n => !n.isRead).length;

  return {
    notifications,
    unreadCount,
    markAsRead,
    markAllAsRead,
    deleteNotification,
    deleteAllNotifications,
    addNotification
  };
}
