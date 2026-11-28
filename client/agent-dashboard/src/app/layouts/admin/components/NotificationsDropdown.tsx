import React, { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router';
import { Bell, Users, Sparkles, CreditCard, Info, Headphones, CheckCircle2, Loader2, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import {
  useGetNotificationsQuery,
  useMarkAsReadMutation,
  useMarkAllAsReadMutation,
  useClearAllNotificationsMutation,
  Notification,
} from '../../../api/notificationApi';

interface NotificationsDropdownProps {
  isOpen: boolean;
  onClose: () => void;
}

// Type-based icon and color mapping
const typeConfig: Record<string, { icon: React.ElementType; bg: string; iconColor: string }> = {
  new_lead: { icon: Users, bg: 'bg-blue-100', iconColor: 'text-blue-600' },
  offer: { icon: CreditCard, bg: 'bg-green-100', iconColor: 'text-green-600' },
  trial_ending: { icon: Info, bg: 'bg-orange-100', iconColor: 'text-orange-600' },
  required_action: { icon: Sparkles, bg: 'bg-gradient-to-br from-purple-500 to-pink-500', iconColor: 'text-white' },
  support_resolution: { icon: Headphones, bg: 'bg-teal-100', iconColor: 'text-teal-600' },
  payment_approved: { icon: CreditCard, bg: 'bg-emerald-100', iconColor: 'text-emerald-600' },
  payment_rejected: { icon: CreditCard, bg: 'bg-rose-100', iconColor: 'text-rose-600' },
};

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins} min${mins > 1 ? 's' : ''} ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} hour${hours > 1 ? 's' : ''} ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} day${days > 1 ? 's' : ''} ago`;
  return new Date(dateStr).toLocaleDateString();
}

function NotificationItem({ notif, onClick }: { notif: Notification; onClick: () => void }) {
  const config = typeConfig[notif.type] || typeConfig.required_action;
  const Icon = config.icon;

  return (
    <div
      onClick={onClick}
      className={`p-3 border-b border-gray-100 hover:bg-gray-50 transition-colors cursor-pointer flex gap-3 ${!notif.isRead ? 'bg-blue-50/40' : ''}`}
    >
      <div className={`w-8 h-8 rounded-full ${config.bg} flex items-center justify-center flex-shrink-0 mt-0.5`}>
        <Icon className={`w-4 h-4 ${config.iconColor}`} />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm text-gray-900 leading-snug">
          <span className="font-semibold">{notif.title}</span>
        </p>
        <p className="text-xs text-gray-600 mt-0.5 line-clamp-2 leading-relaxed">{notif.message}</p>
        <p className="text-[10px] text-gray-400 mt-1">{timeAgo(notif.createdAt)}</p>
      </div>
      {!notif.isRead && (
        <div className="w-2 h-2 bg-blue-500 rounded-full mt-1.5 flex-shrink-0"></div>
      )}
    </div>
  );
}

export function NotificationsDropdown({ isOpen, onClose }: NotificationsDropdownProps) {
  const navigate = useNavigate();
  const dropdownRef = useRef<HTMLDivElement>(null);

  const { data, isLoading } = useGetNotificationsQuery(undefined, { skip: !isOpen });
  const [markAsRead] = useMarkAsReadMutation();
  const [markAllAsRead] = useMarkAllAsReadMutation();
  const [clearAllNotifications, { isLoading: isClearing }] = useClearAllNotificationsMutation();

  // Robust document-level outside click listener to close anywhere on screen
  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (e: MouseEvent | TouchEvent) => {
      const target = e.target as HTMLElement;
      // Do not close if clicking inside the dropdown or on the bell button itself
      if (dropdownRef.current && dropdownRef.current.contains(target)) {
        return;
      }
      if (target.closest('button[data-bell-btn]')) {
        return;
      }
      onClose();
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const notifications = data?.data ?? [];
  const hasUnread = notifications.some((n) => !n.isRead);

  const handleNotificationClick = async (notif: Notification) => {
    if (!notif.isRead) {
      try {
        await markAsRead(notif._id).unwrap();
      } catch (err) {
        console.error('Failed to mark notification as read:', err);
      }
    }

    if (notif.type === 'new_lead') {
      navigate('/leads');
    } else if (notif.type === 'support_resolution') {
      navigate('/support');
    } else if (notif.type === 'payment_approved' || notif.type === 'payment_rejected') {
      navigate('/profile?tab=purchases');
    }

    onClose();
  };

  const handleMarkAllRead = async () => {
    try {
      await markAllAsRead().unwrap();
      toast.success('Marked all as read');
    } catch (err) {
      console.error('Failed to mark all as read:', err);
    }
  };

  const handleClearAll = async () => {
    try {
      await clearAllNotifications().unwrap();
      toast.success('All notifications cleared');
    } catch (err) {
      toast.error('Failed to clear notifications');
    }
  };

  return (
    <>
      {/* Background click interceptor backdrop */}
      <div className="fixed inset-0 z-40 bg-transparent" onClick={onClose} />
      
      {/* Dropdown Container */}
      <div 
        ref={dropdownRef}
        className="absolute right-0 mt-2 w-84 sm:w-96 bg-white rounded-2xl border border-gray-200/80 shadow-2xl overflow-hidden z-50 animate-in fade-in duration-150"
      >
        <div className="p-3.5 border-b border-gray-100 flex items-center justify-between bg-gray-50/90">
          <div className="flex items-center gap-2">
            <h3 className="font-bold text-gray-900 text-sm">Notifications</h3>
            {hasUnread && (
              <span className="px-1.5 py-0.5 bg-blue-100 text-blue-700 text-[10px] font-bold rounded-full">
                New
              </span>
            )}
          </div>
          
          <div className="flex items-center gap-2">
            {hasUnread && (
              <button
                onClick={handleMarkAllRead}
                className="text-xs text-blue-600 hover:text-blue-800 font-semibold hover:underline"
              >
                Mark read
              </button>
            )}
            {notifications.length > 0 && (
              <>
                {hasUnread && <span className="text-gray-300 text-xs">|</span>}
                <button
                  onClick={handleClearAll}
                  disabled={isClearing}
                  className="text-xs text-rose-500 hover:text-rose-700 font-semibold flex items-center gap-1 hover:underline disabled:opacity-50 transition-colors"
                >
                  <Trash2 className="w-3 h-3" />
                  Clear all
                </button>
              </>
            )}
          </div>
        </div>

        <div className="max-h-[340px] overflow-y-auto divide-y divide-gray-50">
          {isLoading ? (
            <div className="flex items-center justify-center py-10">
              <Loader2 className="w-5 h-5 text-gray-400 animate-spin" />
            </div>
          ) : notifications.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center px-4">
              <div className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center mb-3">
                <CheckCircle2 className="w-6 h-6 text-gray-400" />
              </div>
              <p className="text-sm text-gray-700 font-semibold">All caught up!</p>
              <p className="text-xs text-gray-400 mt-0.5">No notifications right now</p>
            </div>
          ) : (
            notifications.map((notif) => (
              <NotificationItem 
                key={notif._id} 
                notif={notif} 
                onClick={() => handleNotificationClick(notif)} 
              />
            ))
          )}
        </div>

        {notifications.length > 0 && (
          <div className="p-2.5 border-t border-gray-100 bg-gray-50/60 text-center">
            <button 
              onClick={() => {
                navigate('/profile?tab=purchases');
                onClose();
              }}
              className="text-xs text-gray-600 hover:text-gray-900 font-medium py-0.5 transition-colors"
            >
              Manage billing & subscriptions in Profile →
            </button>
          </div>
        )}
      </div>
    </>
  );
}
