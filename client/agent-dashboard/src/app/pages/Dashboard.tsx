import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router';
import { TrendingUp, MessageCircle, Package, Users, ArrowUpRight, ArrowDownRight, Clock, Zap, Copy, CheckCircle, Globe, IndianRupee, Lock, AlertCircle, ArrowRight } from 'lucide-react';
import { useCRMContext } from '../context/CRMContext';
import { useGetMeQuery, useGetMyPaymentsQuery } from '../api/authApi';
import { useGetPackagesQuery } from '../api/packageApi';

const topPackages = [
  { name: 'Bali Paradise - 7D/6N', enquiries: 45, price: '₹45,000', trend: '+12%' },
  { name: 'Dubai Delight - 5D/4N', enquiries: 38, price: '₹38,000', trend: '+8%' },
  { name: 'Maldives Escape - 6D/5N', enquiries: 32, price: '₹85,000', trend: '+15%' },
  { name: 'Thailand Adventure - 8D/7N', enquiries: 28, price: '₹42,000', trend: '+5%' },
];

const recentEnquiries = [
  { name: 'Rahul Sharma', destination: 'Bali', travelers: 2, date: '2026-03-25', status: 'new', time: '2h ago' },
  { name: 'Priya Patel', destination: 'Dubai', travelers: 4, date: '2026-03-25', status: 'contacted', time: '4h ago' },
  { name: 'Amit Kumar', destination: 'Maldives', travelers: 2, date: '2026-03-24', status: 'new', time: '1d ago' },
  { name: 'Sneha Reddy', destination: 'Thailand', travelers: 3, date: '2026-03-24', status: 'contacted', time: '1d ago' },
  { name: 'Vikram Singh', destination: 'Singapore', travelers: 5, date: '2026-03-23', status: 'new', time: '2d ago' },
];

export function Dashboard() {
  const navigate = useNavigate();
  const { leadsData, leadStatuses, dealValues } = useCRMContext();
  const { data: userData } = useGetMeQuery();
  const { data: pkgData } = useGetPackagesQuery();
  const { data: paymentsRes } = useGetMyPaymentsQuery(undefined, {
    pollingInterval: 5000,
  });
  const myPayments = paymentsRes?.data || [];
  const pendingPayment = myPayments.find((p: any) => p.status === 'pending');
  const rejectedPayment = myPayments.find((p: any) => p.status === 'rejected');
  const agent = userData?.agent;
  const totalPackages = pkgData?.data?.length || 0;

  const [copied, setCopied] = useState(false);

  const marketplaceDomain = (import.meta as any).env.VITE_MARKETPLACE_DOMAIN || 'localhost:5174';
  const subdomainLink = agent?.subdomain 
    ? `${agent.subdomain}.${marketplaceDomain}` 
    : "loading...";

  // Determine if expired
  const isTrial = agent?.planType === 'trial' || !agent?.planType;
  const isPlanExpired = agent?.planExpiredAt ? new Date(agent.planExpiredAt) < new Date() : false;
  const trialEndsAt = agent?.trialEndsAt ? new Date(agent.trialEndsAt).getTime() : Date.now() + 1;
  const trialTimeLeft = trialEndsAt - Date.now();
  const isExpired = (isTrial || isPlanExpired) && trialTimeLeft <= 0 && agent !== undefined;

  // Dynamic stats
  const totalRevenue = Object.values(dealValues).reduce((a, b) => a + b, 0);
  const totalLeads = leadsData.length;
  const convertedLeads = Object.values(leadStatuses).filter(s => s === 'converted').length;
  const newLeads = Object.values(leadStatuses).filter(s => s === 'new').length;
  const contactedLeads = Object.values(leadStatuses).filter(s => s === 'contacted').length;
  const conversionRate = totalLeads ? Math.round((convertedLeads / totalLeads) * 100) : 0;

  const stats = [
    { name: 'Total Revenue', value: totalRevenue > 0 ? `₹${(totalRevenue / 100000).toFixed(1)}L` : '₹0', change: 'Current', icon: IndianRupee, color: 'green', trend: 'up' },
    { name: 'Total Leads', value: totalLeads.toString(), change: `${newLeads} new`, icon: Users, color: 'blue', trend: 'up' },
    { name: 'Contacted', value: contactedLeads.toString(), change: 'In progress', icon: MessageCircle, color: 'teal', trend: 'up' },
    { name: 'Packages', value: totalPackages.toString(), change: 'Active', icon: Package, color: 'purple', trend: 'up' },
    { name: 'Conversion', value: `${conversionRate}%`, change: `${convertedLeads} deals`, icon: TrendingUp, color: 'orange', trend: 'up' },
  ];



  return (
    <div className="space-y-4">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
        <p className="text-sm text-gray-600 mt-1">Welcome back! Here's what's happening today.</p>
      </div>

      {/* Subdomain Link Banner */}
      {isExpired ? (
        <div className="bg-gradient-to-r from-red-50 to-orange-50 border border-red-200 rounded-xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-red-100 rounded-full flex items-center justify-center flex-shrink-0">
              <Lock className="w-5 h-5 text-red-500" />
            </div>
            <div>
              <p className="text-sm font-semibold text-red-700">Subdomain Suspended</p>
              <p className="text-xs text-red-500">Your trial has ended. Purchase a plan to restore your website. Data deleted in 7 days.</p>
            </div>
          </div>
          <div className="flex items-center gap-2 bg-red-100/60 border border-red-200 rounded-lg p-1 w-full sm:w-auto opacity-60 cursor-not-allowed select-none">
            <span className="px-3 text-sm font-medium text-red-400 truncate min-w-[180px] line-through">
              {subdomainLink}
            </span>
            <span className="px-3 py-1.5 bg-red-100 text-red-400 rounded-md text-xs font-semibold flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5" /> Disabled
            </span>
          </div>
        </div>
      ) : (
        <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-100 rounded-xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center flex-shrink-0">
              <Globe className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <p className="text-sm font-semibold text-gray-900">Your Website is Live!</p>
              <p className="text-xs text-gray-600">Share this link with your customers to start getting leads.</p>
            </div>
          </div>
          <div className="flex items-center gap-2 bg-white border border-gray-200 rounded-lg p-1 w-full sm:w-auto">
            <a
              href={`http://${subdomainLink}`}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 text-sm font-medium text-blue-600 hover:text-blue-700 hover:underline truncate min-w-[180px] flex items-center gap-1.5"
              title="Open your live website in a new tab"
            >
              {subdomainLink}
              <ArrowUpRight className="w-3.5 h-3.5 flex-shrink-0" />
            </a>
            <button
              onClick={() => {
                navigator.clipboard.writeText(`http://${subdomainLink}`);
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              }}
              className="px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-600 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-colors"
            >
              {copied ? <><CheckCircle className="w-3.5 h-3.5" /> Copied</> : <><Copy className="w-3.5 h-3.5" /> Copy Link</>}
            </button>
          </div>
        </div>
      )}

      {/* Payment Verification Status Banners */}
      {pendingPayment && (
        <div className="bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-300 rounded-xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-sm animate-in fade-in duration-200">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-amber-100 rounded-full flex items-center justify-center flex-shrink-0 text-amber-700">
              <Clock className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <p className="text-sm font-bold text-amber-900">Payment Verification Under Review</p>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-200 text-amber-900 uppercase">
                  Pending
                </span>
              </div>
              <p className="text-xs text-amber-800 mt-0.5">
                Your payment for plan <span className="font-semibold uppercase">{pendingPayment.planType}</span> (UTR: <code className="font-mono font-bold bg-amber-100 px-1 py-0.2 rounded">{pendingPayment.utrNumber}</code>) is being verified by SuperAdmin.
              </p>
            </div>
          </div>
          <button
            onClick={() => navigate('/pricing')}
            className="px-3.5 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors flex-shrink-0 shadow-sm"
          >
            <span>View Receipt & Status</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {rejectedPayment && !pendingPayment && (
        <div className="bg-gradient-to-r from-red-50 to-rose-50 border border-red-300 rounded-xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-sm animate-in fade-in duration-200">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-red-100 rounded-full flex items-center justify-center flex-shrink-0 text-red-600">
              <AlertCircle className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-red-900">Payment Verification Rejected</p>
              <p className="text-xs text-red-700 mt-0.5">
                SuperAdmin remark: <span className="font-semibold">{rejectedPayment.rejectionReason || 'UTR not verified.'}</span>. Please submit a valid payment proof.
              </p>
            </div>
          </div>
          <button
            onClick={() => navigate('/pricing')}
            className="px-3.5 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors flex-shrink-0 shadow-sm"
          >
            <span>Re-submit Payment</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {stats.map((stat) => {
          const Icon = stat.icon;
          const gradients = {
            blue: 'from-blue-500 to-blue-600',
            green: 'from-emerald-500 to-emerald-600',
            teal: 'from-teal-500 to-teal-600',
            purple: 'from-purple-500 to-purple-600',
            orange: 'from-orange-500 to-red-500',
          }[stat.color];

          const shadows = {
            blue: 'shadow-blue-500/30',
            green: 'shadow-emerald-500/30',
            teal: 'shadow-teal-500/30',
            purple: 'shadow-purple-500/30',
            orange: 'shadow-orange-500/30',
          }[stat.color];

          return (
            <div
              key={stat.name}
              className={`bg-white/80 backdrop-blur-sm rounded-xl border border-gray-200/50 p-4 shadow-sm transition-all duration-200 group ${stat.name === 'Total Revenue' ? 'cursor-pointer hover:shadow-green-500/20 hover:border-green-300' : 'hover:shadow-lg'}`}
              onClick={stat.name === 'Total Revenue' ? () => navigate('/revenue') : undefined}
            >
              <div className="flex items-start justify-between mb-3">
                <div className={`w-10 h-10 rounded-lg bg-gradient-to-br ${gradients} flex items-center justify-center shadow-md ${shadows}`}>
                  <Icon className="w-5 h-5 text-white" />
                </div>
                <div className="flex items-center gap-1 text-xs font-semibold text-green-600">
                  <ArrowUpRight className="w-3 h-3" />
                  {stat.change}
                </div>
              </div>
              <div>
                <p className="text-2xl font-bold text-gray-900 mb-0.5">{stat.value}</p>
                <p className="text-xs text-gray-600">{stat.name}</p>
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Top Performing Packages */}
        <div className="bg-white/80 backdrop-blur-sm rounded-xl border border-gray-200/50 shadow-sm hover:shadow-lg transition-all duration-200">
          <div className="p-4 border-b border-gray-100">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-gray-900">Top Performing Packages</h2>
              <span className="text-xs text-blue-600 font-medium cursor-pointer hover:underline">View All</span>
            </div>
          </div>
          <div className="p-4">
            <div className="space-y-3">
              {topPackages.map((pkg, index) => (
                <div key={index} className="flex items-center gap-3 p-3 rounded-lg hover:bg-gradient-to-r hover:from-blue-50 hover:to-purple-50 transition-all duration-200 group">
                  <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-600 to-purple-600 flex items-center justify-center text-white text-xs font-bold shadow-md shadow-blue-500/30">
                    #{index + 1}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-gray-900 group-hover:text-blue-600 transition-colors truncate">{pkg.name}</p>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-xs text-gray-600">{pkg.enquiries} enquiries</span>
                      <span className="text-xs font-medium text-green-600">{pkg.trend}</span>
                    </div>
                  </div>
                  <p className="text-sm font-semibold text-gray-900">{pkg.price}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Recent Enquiries */}
        <div className="bg-white/80 backdrop-blur-sm rounded-xl border border-gray-200/50 shadow-sm hover:shadow-lg transition-all duration-200">
          <div className="p-4 border-b border-gray-100">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-gray-900">Recent Enquiries</h2>
              <span className="text-xs text-blue-600 font-medium cursor-pointer hover:underline">View All</span>
            </div>
          </div>
          <div className="p-4">
            <div className="space-y-3">
              {recentEnquiries.map((enquiry, index) => (
                <div key={index} className="flex items-center gap-3 p-4 rounded-xl hover:bg-gradient-to-r hover:from-green-50 hover:to-emerald-50 transition-all duration-200 group">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-600 to-purple-600 flex items-center justify-center text-white text-sm font-semibold shadow-md">
                    {enquiry.name.split(' ').map(n => n[0]).join('')}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-gray-900 group-hover:text-green-600 transition-colors truncate">{enquiry.name}</p>
                    <p className="text-sm text-gray-600 truncate">
                      {enquiry.destination} • {enquiry.travelers} travelers
                    </p>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <span className={`inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-semibold mb-1 ${enquiry.status === 'new'
                        ? 'bg-green-100 text-green-700 ring-1 ring-green-600/20'
                        : 'bg-gray-100 text-gray-700'
                      }`}>
                      {enquiry.status === 'new' ? '🆕' : '✓'}
                    </span>
                    <p className="text-xs text-gray-500">{enquiry.time}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>

  );
}