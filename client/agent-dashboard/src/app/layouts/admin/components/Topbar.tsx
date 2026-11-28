import React, { useState } from 'react';
import { Link } from 'react-router';
import { Menu, Crown, Bell } from 'lucide-react';
import { NotificationsDropdown } from './NotificationsDropdown';
import { UserDropdown } from './UserDropdown';
import { useGetUnreadCountQuery } from '../../../api/notificationApi';
import { useGetMeQuery } from '../../../api/authApi';
import { useSocket } from '../../../hooks/useSocket';
import { useSelector } from 'react-redux';
import { RootState } from '../../../store';

interface TopbarProps {
  onOpenSidebar: () => void;
}

export function Topbar({ onOpenSidebar }: TopbarProps) {
  const [notifOpen, setNotifOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  const { isAuthenticated } = useSelector((state: RootState) => state.auth);
  const { data: unreadData } = useGetUnreadCountQuery(undefined, { pollingInterval: 60000 });
  const unreadCount = unreadData?.count ?? 0;

  // Real Agent Data for dynamic Plan Badge
  const { data: meData } = useGetMeQuery();
  const agent = meData?.agent;

  const planType = agent?.planType || 'trial';
  const isTrial = planType === 'trial';
  const isPlanExpired = agent?.planExpiredAt ? new Date(agent.planExpiredAt) < new Date() : false;
  const trialEndsAt = agent?.trialEndsAt ? new Date(agent.trialEndsAt).getTime() : 0;
  const trialDaysLeft = Math.max(0, Math.ceil((trialEndsAt - Date.now()) / (1000 * 60 * 60 * 24)));
  const isExpired = isPlanExpired || (isTrial && trialEndsAt > 0 && trialEndsAt < Date.now());

  const planLabels: Record<string, string> = {
    trial: 'Free Trial',
    monthly: 'Monthly Plan',
    '6_months': '6 Months Plan',
    yearly: 'Yearly Plan',
    lifetime: 'Lifetime Access',
  };

  const planName = planLabels[planType] || 'Free Trial';
  const planStatus = isExpired
    ? 'Expired'
    : isTrial
    ? `${trialDaysLeft}d Left`
    : 'Active';

  const planGradient = isExpired
    ? 'from-red-600 to-orange-600 shadow-red-500/20'
    : isTrial
    ? 'from-blue-600 to-indigo-600 shadow-blue-500/20'
    : 'from-purple-600 to-pink-600 shadow-purple-500/30';

  // Connect to Socket.io for real-time notification updates
  useSocket(isAuthenticated);

  return (
    <header className="sticky top-0 z-30 bg-white/80 backdrop-blur-xl border-b border-gray-200/50 shadow-sm h-[65px]">
      <div className="px-4 sm:px-6 lg:px-8 h-full flex items-center">
        <div className="flex items-center justify-between w-full">
          <button
            onClick={onOpenSidebar}
            className="lg:hidden p-2.5 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-xl transition-colors"
          >
            <Menu className="w-6 h-6" />
          </button>
          
          <div className="flex items-center gap-3 ml-auto">
            {/* Current Plan Badge */}
            <Link
              to="/pricing"
              className={`hidden md:flex items-center gap-2 px-3.5 py-1.5 bg-gradient-to-r ${planGradient} text-white rounded-xl hover:shadow-lg transition-all group`}
            >
              <Crown className="w-4 h-4 flex-shrink-0" />
              <div className="text-left">
                <p className="text-xs font-semibold leading-tight">{planName}</p>
                <p className="text-[10px] opacity-90 leading-tight font-medium uppercase tracking-wider">{planStatus}</p>
              </div>
            </Link>

            <div className="relative">
              <button 
                data-bell-btn="true"
                onClick={() => setNotifOpen(!notifOpen)}
                className="p-2.5 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-xl transition-colors relative"
              >
                <Bell className="w-5 h-5" />
                {unreadCount > 0 && (
                  <span className="absolute top-1 right-1 min-w-[18px] h-[18px] bg-red-500 rounded-full flex items-center justify-center text-[10px] font-bold text-white px-1">
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </button>

              <NotificationsDropdown isOpen={notifOpen} onClose={() => setNotifOpen(false)} />
            </div>

            <UserDropdown 
              isOpen={userMenuOpen} 
              onClose={() => setUserMenuOpen(false)} 
              toggleOpen={() => setUserMenuOpen(!userMenuOpen)} 
            />
          </div>
        </div>
      </div>
    </header>
  );
}
