import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Check, Zap, ArrowRight, QrCode, Copy, CheckCircle, Loader2, X, AlertCircle, Clock, Receipt } from 'lucide-react';
import { toast } from 'sonner';
import { useGetMeQuery, useGetMyPaymentsQuery, useSubmitPaymentProofMutation } from '../api/authApi';

const plans = [
  {
    key: 'monthly',
    name: 'Monthly',
    price: '₹499',
    perDay: '₹17/day',
    billing: 'Billed monthly',
    tagline: 'Start anytime',
    savings: null,
    badge: null,
    popular: false,
    features: [
      'Travel marketplace website',
      'Full admin panel',
      'Bring your own domain',
      'Package management',
      'Enquiry tracking & pipeline',
      '1-week free trial',
    ],
    buttonText: 'Get Started',
    gradient: 'from-blue-500 to-cyan-500',
  },
  {
    key: '6_months',
    name: '6 Months',
    price: '₹2,499',
    perDay: '₹14/day',
    billing: 'Save ₹495',
    tagline: 'Save 17%',
    savings: '17%',
    badge: null,
    popular: false,
    features: [
      'Everything in Monthly',
      'Domain included (free for 1 year)',
      'Priority email support',
      'Package management',
      'Enquiry tracking & pipeline',
      '1-week free trial',
    ],
    buttonText: 'Get Started',
    gradient: 'from-green-500 to-emerald-500',
  },
  {
    key: 'yearly',
    name: 'Yearly',
    price: '₹3,999',
    perDay: '₹11/day',
    billing: 'Save ₹1,989',
    tagline: 'Save 33%',
    savings: '33%',
    badge: 'Most Popular',
    popular: true,
    features: [
      'Everything in 6-Month',
      'Domain included (free for 1 year)',
      'Priority WhatsApp support',
      'Quarterly content updates',
      'SEO meta setup included',
      '1-week free trial',
    ],
    buttonText: 'Get Started',
    gradient: 'from-purple-500 to-pink-500',
  },
  {
    key: 'lifetime',
    name: 'Lifetime',
    price: '₹14,999',
    perDay: 'One-time',
    billing: 'Pay once, yours forever',
    tagline: '78 spots left',
    savings: null,
    badge: null,
    popular: false,
    features: [
      'Everything in Yearly',
      'Domain included (free for 1 year)',
      'Dedicated support',
      'Ongoing content updates',
      'First access to new features',
      'No renewal. Ever.',
    ],
    buttonText: 'Claim Lifetime',
    gradient: 'from-orange-500 to-red-500',
  },
];

export function Pricing() {
  const navigate = useNavigate();
  const [selectedPlan, setSelectedPlan] = useState<any>(null);
  const [utrNumber, setUtrNumber] = useState('');
  const [copied, setCopied] = useState(false);

  // Real data hooks
  const { data: meData } = useGetMeQuery();
  const agent = meData?.agent;

  const { data: paymentsRes } = useGetMyPaymentsQuery(undefined, {
    pollingInterval: 4000, // Live poll every 4s for instant SuperAdmin approval/rejection updates
  });
  const myPayments = paymentsRes?.data || [];

  const [submitPaymentProof, { isLoading: submitting }] = useSubmitPaymentProofMutation();

  const pendingPayment = myPayments.find((p: any) => p.status === 'pending');
  const rejectedPayment = myPayments.find((p: any) => p.status === 'rejected');

  const planDisplayNames: Record<string, string> = {
    'trial': 'Free Trial (7 Days)',
    'monthly': 'Monthly Plan',
    '6_months': '6 Months Plan',
    'yearly': 'Yearly Plan',
    'lifetime': 'Lifetime Access',
  };

  const currentPlanName = planDisplayNames[agent?.planType || 'trial'] || 'Free Trial';
  const planExpiryDate = agent?.planExpiry
    ? new Date(agent.planExpiry).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
    : agent?.trialEndsAt
    ? new Date(agent.trialEndsAt).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
    : 'Active';

  const handleCopyUpi = () => {
    navigator.clipboard.writeText('orbitle@icici');
    setCopied(true);
    toast.success('UPI ID copied to clipboard!');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSubmitProof = async () => {
    if (!utrNumber || utrNumber.trim().length < 6) {
      toast.error('Please enter a valid 12-digit UPI UTR / Reference number.');
      return;
    }

    try {
      const res = await submitPaymentProof({
        planType: selectedPlan.key,
        utrNumber: utrNumber.trim(),
      }).unwrap();

      toast.success(res.message || 'Payment proof submitted! SuperAdmin will verify within 2-4 hours.');
      setSelectedPlan(null);
      setUtrNumber('');
    } catch (err: any) {
      toast.error(err?.data?.message || err?.message || 'Failed to submit payment proof');
    }
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="text-center max-w-3xl mx-auto">
        <div className="inline-flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-blue-100 to-purple-100 text-blue-700 rounded-full text-sm font-semibold mb-4">
          <Zap className="w-4 h-4" />
          Flexible Pricing Plans
        </div>
        <h1 className="text-4xl font-bold text-gray-900 mb-4">
          Choose Your Perfect Plan
        </h1>
        <p className="text-lg text-gray-600">
          Start with a free trial. Scale as you grow. No hidden fees.
        </p>
      </div>

      {/* Pending Payment Alert Banner */}
      {pendingPayment && (
        <div className="bg-amber-50 border-2 border-amber-300 rounded-2xl p-6 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 animate-in fade-in duration-300">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 bg-amber-100 text-amber-700 rounded-xl flex items-center justify-center flex-shrink-0 mt-0.5">
              <Clock className="w-6 h-6 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-lg font-bold text-amber-900">Payment Verification In Progress</h3>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-200 text-amber-900">
                  Pending Review
                </span>
              </div>
              <p className="text-sm text-amber-800 mt-1">
                Your payment for <strong>{planDisplayNames[pendingPayment.planType] || pendingPayment.planType}</strong> (Amount: ₹{pendingPayment.amount?.toLocaleString('en-IN')}) with UTR <code className="font-mono font-bold bg-amber-100 px-1.5 py-0.5 rounded border border-amber-200">{pendingPayment.utrNumber}</code> is currently being verified by SuperAdmin.
              </p>
              <p className="text-xs text-amber-700 mt-1">
                Submitted on {new Date(pendingPayment.createdAt).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}. Your plan will activate automatically as soon as verified.
              </p>
            </div>
          </div>
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2 flex-shrink-0">
            <span className="px-3 py-1.5 bg-amber-200 text-amber-900 text-xs font-semibold rounded-lg">
              Est. turnaround: 2-4 hours
            </span>
            <button
              onClick={() => navigate('/profile?tab=purchases')}
              className="px-3.5 py-1.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold rounded-lg transition-colors flex items-center gap-1.5 shadow-sm"
            >
              <span>View in Profile</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Rejected Payment Alert Banner */}
      {rejectedPayment && !pendingPayment && (
        <div className="bg-red-50 border-2 border-red-300 rounded-2xl p-6 shadow-sm flex items-start gap-4 animate-in fade-in duration-300">
          <div className="w-12 h-12 bg-red-100 text-red-700 rounded-xl flex items-center justify-center flex-shrink-0 mt-0.5">
            <AlertCircle className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-lg font-bold text-red-900">Previous Payment Verification Rejected</h3>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-red-200 text-red-900">Action Required</span>
            </div>
            <p className="text-sm text-red-800 mt-1">
              SuperAdmin remark: <strong>{rejectedPayment.rejectionReason || 'UTR number was not verified in bank statement.'}</strong>
            </p>
            <p className="text-xs text-red-700 mt-1">
              Please check your payment receipt or re-submit with the correct 12-digit UTR reference number below.
            </p>
          </div>
        </div>
      )}

      {/* Current Active Plan Banner */}
      <div className="bg-gradient-to-r from-blue-600 to-purple-600 rounded-2xl p-6 text-white shadow-xl">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <p className="text-blue-100 text-sm font-medium mb-1">Your Active Plan</p>
            <h3 className="text-2xl font-bold">{currentPlanName}</h3>
            <p className="text-blue-100 mt-1">
              {agent?.planType === 'lifetime'
                ? 'Unlimited Lifetime Access'
                : `Active until ${planExpiryDate}`}
            </p>
          </div>
          <div className="flex gap-3">
            <button
              onClick={() => {
                const el = document.getElementById('pricing-grid');
                el?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="px-5 py-2.5 bg-white text-blue-600 rounded-xl hover:bg-blue-50 transition-all font-medium text-sm"
            >
              Upgrade Plan
            </button>
            <button
              onClick={() => {
                const el = document.getElementById('payment-history');
                el?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="px-5 py-2.5 bg-white/20 backdrop-blur-sm text-white rounded-xl hover:bg-white/30 transition-all font-medium border border-white/30 text-sm"
            >
              View Invoices &amp; Receipts
            </button>
          </div>
        </div>
      </div>

      {/* Pricing Cards */}
      <div id="pricing-grid" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {plans.map((plan) => (
          <div
            key={plan.name}
            className={`relative bg-white/80 backdrop-blur-sm rounded-2xl border-2 transition-all duration-300 overflow-hidden group hover:shadow-2xl ${
              plan.popular 
                ? 'border-purple-500 shadow-xl shadow-purple-500/20 scale-105' 
                : 'border-gray-200/50 hover:border-blue-300'
            }`}
          >
            {/* Badge */}
            {plan.badge && (
              <div className="absolute -top-1 -right-1 bg-gradient-to-r from-purple-600 to-pink-600 text-white px-4 py-1.5 rounded-bl-xl rounded-tr-xl text-xs font-bold shadow-lg">
                {plan.badge}
              </div>
            )}

            {/* Gradient Top Bar */}
            <div className={`h-2 bg-gradient-to-r ${plan.gradient}`}></div>

            <div className="p-6">
              {/* Plan Name */}
              <h3 className="text-xl font-bold text-gray-900 mb-2">{plan.name}</h3>
              
              {/* Tagline */}
              <div className={`inline-flex items-center px-3 py-1 rounded-lg text-xs font-semibold mb-4 ${
                plan.savings 
                  ? 'bg-green-100 text-green-700 ring-1 ring-green-600/20' 
                  : 'bg-gray-100 text-gray-700'
              }`}>
                {plan.tagline}
              </div>

              {/* Price */}
              <div className="mb-4">
                <div className="flex items-baseline gap-2 mb-1">
                  <span className="text-4xl font-bold text-gray-900">{plan.price}</span>
                </div>
                <p className="text-sm text-gray-600">{plan.perDay} · {plan.billing}</p>
              </div>

              {/* CTA Button */}
              <button
                onClick={() => setSelectedPlan(plan)}
                className={`w-full px-4 py-3 bg-gradient-to-r ${plan.gradient} text-white rounded-xl hover:shadow-lg transition-all duration-200 flex items-center justify-center gap-2 font-semibold mb-6 group-hover:scale-105`}
              >
                {plan.buttonText}
                <ArrowRight className="w-5 h-5" />
              </button>

              {/* Features */}
              <div className="space-y-3">
                {plan.features.map((feature, index) => (
                  <div key={index} className="flex items-start gap-3">
                    <div className={`w-5 h-5 rounded-full bg-gradient-to-r ${plan.gradient} flex items-center justify-center flex-shrink-0 mt-0.5`}>
                      <Check className="w-3 h-3 text-white" />
                    </div>
                    <span className="text-sm text-gray-700 leading-tight">{feature}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Dedicated Link to Purchase History Tab in Profile */}
      <div className="bg-white rounded-2xl border border-gray-200 p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-sm hover:shadow-md transition-shadow">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center flex-shrink-0">
            <Receipt className="w-6 h-6" />
          </div>
          <div>
            <h3 className="font-bold text-gray-900 text-base">Payment & Purchase History</h3>
            <p className="text-sm text-gray-500">
              Track all your manual UPI transactions, UTR submissions, verification receipts, and plan invoices in your profile.
            </p>
          </div>
        </div>
        <button
          onClick={() => navigate('/profile?tab=purchases')}
          className="px-5 py-2.5 bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 rounded-xl text-sm font-semibold flex items-center gap-2 transition-colors flex-shrink-0 shadow-sm"
        >
          <span>Go to Purchase History</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {/* Domain Renewal Notice */}
      <div className="bg-amber-50 border border-amber-200 rounded-2xl p-6">
        <div className="flex items-start gap-3">
          <div className="w-6 h-6 rounded-full bg-amber-500 flex items-center justify-center flex-shrink-0 mt-0.5">
            <span className="text-white text-sm font-bold">ℹ</span>
          </div>
          <div>
            <h3 className="font-semibold text-amber-900 mb-1">Domain Renewal Policy</h3>
            <p className="text-sm text-amber-800 leading-relaxed">
              Free domain is provided for the <strong>1 year only</strong>. After 1 year, domain renewal charges will apply to all plans (6 Months, Yearly, and Lifetime). Domain renewal costs are separate from the subscription plan.
            </p>
          </div>
        </div>
      </div>

      {/* FAQ Section */}
      <div className="bg-white/80 backdrop-blur-sm rounded-2xl border border-gray-200/50 p-8 shadow-sm">
        <h2 className="text-2xl font-bold text-gray-900 mb-6">Frequently Asked Questions</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <h3 className="font-semibold text-gray-900 mb-2">Can I cancel anytime?</h3>
            <p className="text-sm text-gray-600">Yes, you can cancel your subscription anytime. No questions asked.</p>
          </div>
          <div>
            <h3 className="font-semibold text-gray-900 mb-2">Do you offer refunds?</h3>
            <p className="text-sm text-gray-600">We offer a 7-day money-back guarantee for all monthly plans.</p>
          </div>
          <div>
            <h3 className="font-semibold text-gray-900 mb-2">Can I upgrade my plan?</h3>
            <p className="text-sm text-gray-600">Yes, you can upgrade anytime and only pay the difference.</p>
          </div>
          <div>
            <h3 className="font-semibold text-gray-900 mb-2">What payment methods do you accept?</h3>
            <p className="text-sm text-gray-600">We accept all major credit cards, debit cards, UPI, and net banking.</p>
          </div>
        </div>
      </div>

      {/* Contact Section */}
      <div className="bg-gradient-to-r from-blue-50 to-purple-50 rounded-2xl border border-blue-100 p-8 text-center">
        <h2 className="text-2xl font-bold text-gray-900 mb-2">Need a custom plan?</h2>
        <p className="text-gray-600 mb-4">
          Contact us for enterprise solutions and custom pricing
        </p>
        <button className="px-6 py-3 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-xl hover:shadow-lg hover:shadow-blue-500/30 transition-all font-medium">
          Contact Sales
        </button>
      </div>

      {/* Manual UPI Payment Modal */}
      {selectedPlan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl relative border border-gray-100">
            {/* Close Button */}
            <button
              onClick={() => {
                setSelectedPlan(null);
                setUtrNumber('');
              }}
              className="absolute top-4 right-4 p-2 text-gray-400 hover:text-gray-700 rounded-full hover:bg-gray-100 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Modal Header */}
            <div className="text-center mb-6">
              <span className="inline-block px-3 py-1 bg-purple-100 text-purple-700 text-xs font-semibold rounded-full mb-2">
                Instant UPI Payment
              </span>
              <h3 className="text-2xl font-bold text-gray-900">
                Upgrade to {selectedPlan.name}
              </h3>
              <p className="text-gray-500 text-sm mt-1">
                Amount to pay: <strong className="text-gray-900 text-base">{selectedPlan.price}</strong>
              </p>
            </div>

            {/* Step 1: Scan & Pay */}
            <div className="bg-gray-50 rounded-xl p-4 border border-gray-200 mb-5 text-center">
              <div className="w-40 h-40 mx-auto bg-white border border-gray-200 rounded-lg p-2 flex flex-col items-center justify-center shadow-inner mb-3">
                <QrCode className="w-28 h-28 text-gray-800" />
                <span className="text-[10px] text-gray-500 font-mono mt-1">SCAN WITH ANY UPI APP</span>
              </div>
              <div className="flex items-center justify-center gap-2">
                <span className="text-sm font-mono text-gray-700 font-semibold">orbitle@icici</span>
                <button
                  onClick={handleCopyUpi}
                  className="px-2.5 py-1 text-xs bg-blue-50 hover:bg-blue-100 text-blue-600 font-medium rounded-lg flex items-center gap-1 transition-colors"
                >
                  {copied ? <CheckCircle className="w-3.5 h-3.5 text-green-600" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? 'Copied' : 'Copy UPI'}
                </button>
              </div>
            </div>

            {/* Step 2: Enter UTR */}
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1.5">
                  Transaction UTR / Reference Number
                </label>
                <input
                  type="text"
                  placeholder="e.g. 412345678901 (12 digits)"
                  value={utrNumber}
                  onChange={(e) => setUtrNumber(e.target.value)}
                  className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-500 text-sm font-mono"
                />
                <p className="text-xs text-gray-400 mt-1">Found in your GPay / PhonePe / Paytm payment receipt details</p>
              </div>

              <button
                onClick={handleSubmitProof}
                disabled={submitting}
                className="w-full py-3 bg-gradient-to-r from-purple-600 to-indigo-600 text-white rounded-xl font-semibold hover:shadow-lg hover:shadow-purple-500/25 transition-all flex items-center justify-center gap-2"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Submitting Proof...
                  </>
                ) : (
                  'Submit Payment for Verification'
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}