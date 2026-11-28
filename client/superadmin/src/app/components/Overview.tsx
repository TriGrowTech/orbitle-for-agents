import { useState, useEffect } from "react";
import { useNavigate } from "react-router";
import { Bell, Clock, AlertCircle, CheckCircle, Loader2, ArrowRight } from "lucide-react";
import { saFetch } from "../api";

interface ActionItem {
  id: string | number;
  type: string;
  agent: string;
  action: string;
  priority: string;
  time: string;
  targetTab?: string;
}

interface StatItem {
  label: string;
  value: string;
}

interface SignupItem {
  name: string;
  email: string;
  date: string;
}

interface TicketItem {
  agent: string;
  subject: string;
  status: string;
}

interface PaymentItem {
  agent: string;
  amount: string;
  plan: string;
  date: string;
}

export function Overview() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [stats, setStats] = useState<StatItem[]>([
    { label: "Total Agents", value: "0" },
    { label: "Active Trials", value: "0" },
    { label: "Paid Agents", value: "0" },
    { label: "Expired Today", value: "0" },
    { label: "Total Revenue", value: "₹0" },
    { label: "Open Support Tickets", value: "0" },
  ]);

  const [todaysActions, setTodaysActions] = useState<ActionItem[]>([]);
  const [recentSignups, setRecentSignups] = useState<SignupItem[]>([]);
  const [recentTickets, setRecentTickets] = useState<TicketItem[]>([]);
  const [recentPayments, setRecentPayments] = useState<PaymentItem[]>([]);

  useEffect(() => {
    async function loadStats() {
      try {
        setLoading(true);
        setError(null);
        const res = await saFetch("/api/sa/dashboard/stats");
        if (res.success && res.data) {
          if (res.data.stats) setStats(res.data.stats);
          if (res.data.todaysActions) setTodaysActions(res.data.todaysActions);
          if (res.data.recentSignups) setRecentSignups(res.data.recentSignups);
          if (res.data.recentTickets) setRecentTickets(res.data.recentTickets);
          if (res.data.recentPayments) setRecentPayments(res.data.recentPayments);
        }
      } catch (err: any) {
        console.error("[OVERVIEW STATS ERROR]", err);
        setError(err.message || "Failed to load dashboard statistics");
      } finally {
        setLoading(false);
      }
    }

    loadStats();
  }, []);

  const getPriorityColor = (priority: string) => {
    if (priority === "high") return "bg-[#fee2e2] text-[#991b1b] border-[#fecaca]";
    if (priority === "medium") return "bg-[#fef3c7] text-[#92400e] border-[#fde68a]";
    return "bg-[#dbeafe] text-[#1e40af] border-[#bfdbfe]";
  };

  const getIcon = (type: string) => {
    switch (type) {
      case "trial_expiring": return <Clock size={16} />;
      case "kyc_pending": return <AlertCircle size={16} />;
      case "payment_failed": return <AlertCircle size={16} />;
      case "support_open": return <Bell size={16} />;
      case "call_scheduled": return <CheckCircle size={16} />;
      default: return <Bell size={16} />;
    }
  };

  const handleActionClick = (action: ActionItem) => {
    if (action.targetTab === "agents") {
      navigate("/agents");
    } else if (action.targetTab === "support") {
      navigate("/support");
    } else {
      navigate("/agents");
    }
  };

  if (loading) {
    return (
      <div className="p-12 flex flex-col items-center justify-center min-h-[500px] text-gray-500">
        <Loader2 className="w-8 h-8 animate-spin text-[#2563eb] mb-3" />
        <p className="text-sm">Loading live SuperAdmin metrics...</p>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-[1440px] mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-[#1e293b]" style={{ fontSize: '24px', fontWeight: 600 }}>Overview Dashboard</h1>
          <p className="text-sm text-[#64748b] mt-0.5">Live platform vitals and operational items across all agencies</p>
        </div>
      </div>

      {error && (
        <div className="mb-6 p-4 bg-amber-50 border border-amber-200 text-amber-800 rounded-lg text-sm flex items-center justify-between">
          <span>{error}</span>
        </div>
      )}

      {/* Today's Actions */}
      <div className="bg-white border border-[#e2e8f0] rounded-lg p-4 mb-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-[#1e293b] flex items-center gap-2" style={{ fontSize: '16px', fontWeight: 600 }}>
            <Bell size={18} />
            Today's Actions
          </h2>
          <span className="px-2.5 py-1 bg-[#2563eb] text-white rounded-full" style={{ fontSize: '12px', fontWeight: 500 }}>
            {todaysActions.length} pending
          </span>
        </div>
        {todaysActions.length === 0 ? (
          <div className="p-4 text-center text-sm text-gray-400 bg-gray-50 rounded-lg border border-dashed border-gray-200">
            No urgent actions pending today! All agent trials and support tickets are in good standing.
          </div>
        ) : (
          <div className="space-y-2">
            {todaysActions.map((action) => (
              <div
                key={action.id}
                className={`flex items-center justify-between p-3 rounded-lg border ${getPriorityColor(action.priority)}`}
              >
                <div className="flex items-center gap-3 flex-1">
                  {getIcon(action.type)}
                  <div className="flex-1">
                    <div style={{ fontSize: '14px', fontWeight: 500 }}>{action.agent}</div>
                    <div style={{ fontSize: '13px', opacity: 0.8 }}>{action.action}</div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span style={{ fontSize: '12px', opacity: 0.7 }}>{action.time}</span>
                  <button
                    onClick={() => handleActionClick(action)}
                    className="px-3 py-1.5 bg-white border border-current rounded hover:opacity-80 transition-opacity flex items-center gap-1"
                    style={{ fontSize: '12px', fontWeight: 500 }}
                  >
                    View
                    <ArrowRight size={12} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 mb-8">
        {stats.map((stat) => (
          <div key={stat.label} className="bg-white border border-[#e2e8f0] rounded-lg p-4 shadow-sm">
            <div className="text-[#64748b] mb-1 truncate" style={{ fontSize: '12px' }}>{stat.label}</div>
            <div className="text-[#1e293b]" style={{ fontSize: '24px', fontWeight: 600 }}>{stat.value}</div>
          </div>
        ))}
      </div>

      {/* Activity Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Signups */}
        <div className="bg-white border border-[#e2e8f0] rounded-lg shadow-sm">
          <div className="p-4 border-b border-[#e2e8f0] flex items-center justify-between">
            <h3 className="text-[#1e293b]" style={{ fontSize: '16px', fontWeight: 600 }}>Recent Signups</h3>
            <button
              onClick={() => navigate('/agents')}
              className="text-xs text-[#2563eb] hover:underline font-medium"
            >
              View All
            </button>
          </div>
          <div>
            {recentSignups.length === 0 ? (
              <div className="p-6 text-center text-xs text-gray-400">No agents registered yet.</div>
            ) : (
              recentSignups.map((signup, idx) => (
                <div key={idx} className={`p-4 ${idx % 2 === 1 ? 'bg-[#f0f4fa]' : ''} border-b last:border-b-0 border-[#f1f5f9]`}>
                  <div className="text-[#1e293b] mb-0.5" style={{ fontSize: '14px', fontWeight: 500 }}>{signup.name}</div>
                  <div className="text-[#64748b]" style={{ fontSize: '12px' }}>{signup.email}</div>
                  <div className="text-[#64748b] mt-1" style={{ fontSize: '11px' }}>Joined {signup.date}</div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Recent Support Tickets */}
        <div className="bg-white border border-[#e2e8f0] rounded-lg shadow-sm">
          <div className="p-4 border-b border-[#e2e8f0] flex items-center justify-between">
            <h3 className="text-[#1e293b]" style={{ fontSize: '16px', fontWeight: 600 }}>Recent Support Tickets</h3>
            <button
              onClick={() => navigate('/support')}
              className="text-xs text-[#2563eb] hover:underline font-medium"
            >
              View All
            </button>
          </div>
          <div>
            {recentTickets.length === 0 ? (
              <div className="p-6 text-center text-xs text-gray-400">No open support tickets.</div>
            ) : (
              recentTickets.map((ticket, idx) => (
                <div key={idx} className={`p-4 ${idx % 2 === 1 ? 'bg-[#f0f4fa]' : ''} border-b last:border-b-0 border-[#f1f5f9]`}>
                  <div className="text-[#1e293b] mb-0.5" style={{ fontSize: '14px', fontWeight: 500 }}>{ticket.agent}</div>
                  <div className="text-[#64748b] mb-2 truncate" style={{ fontSize: '12px' }}>{ticket.subject}</div>
                  <span className={`inline-block px-2 py-0.5 rounded-full ${ticket.status === 'Open' ? 'bg-[#fef3c7] text-[#92400e]' : (ticket.status === 'In Progress' ? 'bg-[#dbeafe] text-[#1e40af]' : 'bg-[#d1fae5] text-[#065f46]')}`} style={{ fontSize: '11px' }}>
                    {ticket.status}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Recent Payments */}
        <div className="bg-white border border-[#e2e8f0] rounded-lg shadow-sm">
          <div className="p-4 border-b border-[#e2e8f0] flex items-center justify-between">
            <h3 className="text-[#1e293b]" style={{ fontSize: '16px', fontWeight: 600 }}>Recent Payments</h3>
            <span className="text-xs text-gray-400 font-medium">Subscriptions</span>
          </div>
          <div>
            {recentPayments.length === 0 ? (
              <div className="p-6 text-center text-xs text-gray-400">No paid subscriptions yet.</div>
            ) : (
              recentPayments.map((payment, idx) => (
                <div key={idx} className={`p-4 ${idx % 2 === 1 ? 'bg-[#f0f4fa]' : ''} border-b last:border-b-0 border-[#f1f5f9]`}>
                  <div className="text-[#1e293b] mb-0.5" style={{ fontSize: '14px', fontWeight: 500 }}>{payment.agent}</div>
                  <div className="text-[#2563eb] mb-1" style={{ fontSize: '16px', fontWeight: 600 }}>{payment.amount}</div>
                  <div className="text-[#64748b]" style={{ fontSize: '11px' }}>{payment.plan} • {payment.date}</div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
