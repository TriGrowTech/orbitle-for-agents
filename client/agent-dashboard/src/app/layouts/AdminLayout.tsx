import { useState, useEffect } from 'react';
import { Outlet, useLocation } from 'react-router';
import { ShieldAlert, XCircle, Mail, RefreshCw, LogOut } from 'lucide-react';
import { useDispatch } from 'react-redux';
import { toast } from 'sonner';
import { CRMProvider } from '../context/CRMContext';
import { SettingsModal } from '../components/SettingsModal';
import { Footer } from '../components/Footer';
import { Sidebar } from './admin/components/Sidebar';
import { Topbar } from './admin/components/Topbar';
import { TrialBanner } from './admin/components/TrialBanner';
import { TrialExpiredScreen } from './admin/components/TrialExpiredScreen';
import { useGetMeQuery, useLogoutMutation, authApi } from '../api/authApi';
import { clearAuth } from '../features/auth/authSlice';

const websiteItems = ['/branding', '/banners', '/content', '/testimonials'];
const adminItems = ['/seo', '/pricing', '/legal'];
// Pages that remain accessible even when trial has expired
const allowedWhenExpired = ['/pricing', '/support'];

export function AdminLayout() {
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [isAtBottom, setIsAtBottom] = useState(false);

  const [activeContext, setActiveContext] = useState<'website' | 'admin' | null>(() => {
    const currentPath = location.pathname;
    if (websiteItems.some(path => path === currentPath)) return 'website';
    if (adminItems.some(path => path === currentPath)) return 'admin';
    return null;
  });

  useEffect(() => {
    const currentPath = location.pathname;
    if (websiteItems.some(path => path === currentPath)) {
      setActiveContext('website');
    } else if (adminItems.some(path => path === currentPath)) {
      setActiveContext('admin');
    } else {
      setActiveContext(null);
    }
  }, [location.pathname]);

  const dispatch = useDispatch();
  const [logout] = useLogoutMutation();

  const { data, refetch } = useGetMeQuery(undefined, {
    pollingInterval: 3000, // Check every 3s so SuperAdmin deactivation updates in near real-time
  });
  const agent = data?.agent;

  const handleLogout = async () => {
    try {
      await logout().unwrap();
    } catch (err) {
      console.error('Logout error:', err);
    }
    dispatch(clearAuth());
    dispatch(authApi.util.resetApiState());
    const landingUrl = (import.meta as any).env.VITE_LANDING_PAGE_URL || 'http://localhost:3000';
    window.location.href = `${landingUrl}/agents`;
  };
  
  // Trial / expiry logic
  const isTrial = agent?.planType === 'trial' || !agent?.planType;
  const isPlanExpired = agent?.planExpiredAt ? new Date(agent.planExpiredAt) < new Date() : false;

  const [trialEndsAt, setTrialEndsAt] = useState<number>(() => {
    if (!agent) return Date.now() + 7 * 24 * 60 * 60 * 1000;
    return new Date(agent.trialEndsAt || Date.now() + 7 * 24 * 60 * 60 * 1000).getTime();
  });

  const [timeLeft, setTimeLeft] = useState(0);

  useEffect(() => {
    if (!agent || (!isTrial && !isPlanExpired)) return;
    if (agent.trialEndsAt) setTrialEndsAt(new Date(agent.trialEndsAt).getTime());
  }, [agent]);

  useEffect(() => {
    if (!isTrial && !isPlanExpired) return;

    const updateTimer = () => {
      const now = Date.now();
      const difference = trialEndsAt - now;
      setTimeLeft(Math.max(0, difference));
    };

    updateTimer();
    const timer = setInterval(updateTimer, 1000);
    return () => clearInterval(timer);
  }, [trialEndsAt, isTrial, isPlanExpired]);

  // Dev-mode reset: extend trial by 7 days from now
  const handleDevReset = () => {
    setTrialEndsAt(Date.now() + 7 * 24 * 60 * 60 * 1000);
  };

  // Dev-mode end trial: immediately expire
  const handleDevEndTrial = () => {
    setTrialEndsAt(Date.now() - 1000);
  };

  const days = Math.floor(timeLeft / (1000 * 60 * 60 * 24));
  const hours = Math.floor((timeLeft % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
  const minutes = Math.floor((timeLeft % (1000 * 60 * 60)) / (1000 * 60));
  const seconds = Math.floor((timeLeft % (1000 * 60)) / 1000);

  useEffect(() => {
    const handleScroll = () => {
      const scrolledToBottom = window.innerHeight + window.scrollY >= document.body.offsetHeight - 60;
      setIsAtBottom(scrolledToBottom);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const isExpired = (isTrial || isPlanExpired) && timeLeft <= 0 && agent !== undefined;
  const isAllowedWhenExpired = allowedWhenExpired.some(p => location.pathname.startsWith(p));
  const isDeactivated = agent !== undefined && agent.isActive === false;

  return (
    <CRMProvider>
      <div className={`min-h-screen flex flex-col bg-gradient-to-br from-slate-50 via-blue-50/30 to-purple-50/20 relative transition-all duration-300 ${isDeactivated ? 'filter blur-md pointer-events-none select-none max-h-screen overflow-hidden' : ''}`}>
        <div className="flex-1 flex w-full max-w-[100vw]">
          <Sidebar
            isOpen={sidebarOpen}
            onClose={() => setSidebarOpen(false)}
            activeContext={activeContext}
            setActiveContext={setActiveContext}
            isAtBottom={isAtBottom}
          />

          <div className="flex-1 flex flex-col min-w-0">
            <Topbar onOpenSidebar={() => setSidebarOpen(true)} />

            <main className="p-3 sm:p-4 lg:p-5 flex-1">
              {isTrial && !isExpired && <TrialBanner days={days} hours={hours} minutes={minutes} seconds={seconds} onDevEndTrial={handleDevEndTrial} />}
              {isExpired && !isAllowedWhenExpired
                ? <TrialExpiredScreen onDevReset={handleDevReset} />
                : <Outlet />
              }
            </main>
          </div>
        </div>

        <div className="w-full relative z-[60] bg-white border-t border-gray-200/50 shadow-[0_-10px_40px_rgba(0,0,0,0.03)]">
          <Footer />
        </div>

        <SettingsModal isOpen={settingsOpen} onClose={() => setSettingsOpen(false)} />
      </div>

      {/* Account Deactivated Modal Overlay */}
      {isDeactivated && (
        <div className="fixed inset-0 z-[999] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-md animate-in fade-in duration-300">
          <div className="bg-white rounded-3xl max-w-lg w-full p-8 shadow-2xl border border-red-100 text-center relative overflow-hidden pointer-events-auto animate-in zoom-in-95 duration-200">
            {/* Top Red Gradient Accent Stripe */}
            <div className="absolute top-0 left-0 right-0 h-2 bg-gradient-to-r from-red-500 via-rose-500 to-amber-500" />

            {/* Alert Badge Icon */}
            <div className="w-20 h-20 bg-red-50 border-4 border-red-100 rounded-3xl flex items-center justify-center mx-auto mb-5 text-red-600 shadow-inner">
              <ShieldAlert className="w-10 h-10 animate-pulse" />
            </div>

            {/* Status Pill */}
            <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-red-100 text-red-700 text-xs font-bold rounded-full uppercase tracking-wider mb-3">
              <span className="w-2 h-2 rounded-full bg-red-500 animate-ping" />
              Account Inactive
            </div>

            {/* Heading */}
            <h2 className="text-2xl font-extrabold text-gray-900 mb-2">
              Your Agency Account is Inactive
            </h2>

            <p className="text-sm text-gray-600 leading-relaxed mb-6">
              Your agency account has been deactivated by the Orbitle Administration. Your public storefront is currently offline, customer enquiries are paused, and dashboard access is temporarily suspended.
            </p>

            {/* Account Details Box */}
            <div className="bg-gray-50 border border-gray-200/80 rounded-2xl p-4 text-left mb-6 space-y-2 text-xs">
              <div className="flex justify-between items-center py-1 border-b border-gray-200/60">
                <span className="text-gray-500 font-medium">Agency Name:</span>
                <span className="font-bold text-gray-800">{agent?.businessName || agent?.name || 'Agent'}</span>
              </div>
              <div className="flex justify-between items-center py-1 border-b border-gray-200/60">
                <span className="text-gray-500 font-medium">Registered Email:</span>
                <span className="font-mono text-gray-800">{agent?.email}</span>
              </div>
              <div className="flex justify-between items-center py-1">
                <span className="text-gray-500 font-medium">Status:</span>
                <span className="font-bold text-red-600 flex items-center gap-1">
                  <XCircle className="w-3.5 h-3.5" /> Suspended by SuperAdmin
                </span>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="space-y-3">
              <div className="flex flex-col sm:flex-row gap-3">
                <a
                  href={`mailto:support@orbitle.in?subject=Reactivation%20Request%20-%20${encodeURIComponent(agent?.businessName || agent?.name || 'Agency')}`}
                  className="flex-1 py-3 px-4 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl font-semibold text-sm hover:shadow-lg hover:shadow-blue-500/25 transition-all flex items-center justify-center gap-2"
                >
                  <Mail className="w-4 h-4" />
                  <span>Contact Support</span>
                </a>
                <button
                  onClick={() => {
                    refetch();
                    toast.info('Checking account status with server...');
                  }}
                  className="flex-1 py-3 px-4 bg-gray-100 hover:bg-gray-200 text-gray-800 rounded-xl font-semibold text-sm transition-colors flex items-center justify-center gap-2"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>Refresh Status</span>
                </button>
              </div>

              <button
                onClick={handleLogout}
                className="w-full py-2.5 text-xs text-gray-500 hover:text-red-600 font-medium transition-colors flex items-center justify-center gap-1.5"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Log out from account</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </CRMProvider>
  );
}