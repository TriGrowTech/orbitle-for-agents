import { useState, useEffect, useRef } from 'react';
import { useSearchParams, useNavigate } from 'react-router';
import { User, Shield, CreditCard, Clock, Activity, Settings, TrendingUp, Package, CheckCircle, FileText, UploadCloud, Loader2, Globe, ExternalLink, AlertCircle, XCircle, Receipt, ArrowRight } from 'lucide-react';
import { Input } from "../components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select";
import { toast } from 'sonner';
import { useGetMeQuery, useGetMyPaymentsQuery, useUpdateProfileMutation, useUpdatePasswordMutation, useForgotPasswordMutation, useResetPasswordMutation, useCompleteOnboardingMutation, useCheckSubdomainQuery, useGetKycStatusQuery, useUploadKycDocMutation, useSubmitKycMutation } from '../api/authApi';

export function Profile() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const tabParam = searchParams.get('tab');
  const initialTab = (tabParam === 'purchases' || tabParam === 'billing' || tabParam === 'purchase-history')
    ? 'Purchase History'
    : tabParam === 'kyc'
    ? 'Verification & KYC'
    : 'Agent Details';

  const [activeTab, setActiveTab] = useState(initialTab);

  useEffect(() => {
    const tab = searchParams.get('tab');
    if (tab === 'purchases' || tab === 'billing' || tab === 'purchase-history') {
      setActiveTab('Purchase History');
    } else if (tab === 'kyc') {
      setActiveTab('Verification & KYC');
    }
  }, [searchParams]);

  // Fetch agent details
  const { data, isLoading } = useGetMeQuery();
  const agent = data?.agent;

  // Real payment requests ledger
  const { data: paymentsRes } = useGetMyPaymentsQuery(undefined, { pollingInterval: 4000 });
  const myPayments = paymentsRes?.data || [];

  // Mutations
  const [updateProfile, { isLoading: isUpdatingProfile }] = useUpdateProfileMutation();
  const [updatePassword, { isLoading: isUpdatingPassword }] = useUpdatePasswordMutation();
  const [forgotPassword, { isLoading: isForgotLoading }] = useForgotPasswordMutation();
  const [resetPassword, { isLoading: isResettingPassword }] = useResetPasswordMutation();
  const [completeOnboarding, { isLoading: isSavingSubdomain }] = useCompleteOnboardingMutation();

  // KYC Verification state
  const { data: kycRes, isLoading: isKycLoading } = useGetKycStatusQuery();
  const kyc = kycRes?.kyc || { status: 'not_submitted' };
  const [uploadKycDoc, { isLoading: isUploadingKyc }] = useUploadKycDocMutation();
  const [submitKyc, { isLoading: isSubmittingKyc }] = useSubmitKycMutation();
  const [selectedDocType, setSelectedDocType] = useState('gst');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleKycFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      toast.error('File size exceeds 10MB limit.');
      return;
    }

    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('docType', selectedDocType);

      const res = await uploadKycDoc(formData).unwrap();
      toast.success(res.message || 'Document uploaded successfully!');
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch (err: any) {
      toast.error(err?.data?.message || err?.message || 'Failed to upload document');
    }
  };

  const handleKycSubmit = async () => {
    try {
      const res = await submitKyc().unwrap();
      toast.success(res.message || 'KYC submitted successfully for review!');
    } catch (err: any) {
      toast.error(err?.data?.message || err?.message || 'Failed to submit KYC');
    }
  };

  // Subdomain state
  const [subdomainInput, setSubdomainInput] = useState('');
  const [subdomainCheckValue, setSubdomainCheckValue] = useState('');
  const subdomainDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { data: subdomainCheck } = useCheckSubdomainQuery(subdomainCheckValue, {
    skip: !subdomainCheckValue || subdomainCheckValue.length < 2,
  });

  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState("");

  // Local state for forms
  const [profileForm, setProfileForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    whatsapp: '',
  });

  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
  });

  // Hydrate form when data arrives
  useEffect(() => {
    if (agent) {
      const nameParts = (agent.name || '').split(' ');
      setProfileForm({
        firstName: nameParts[0] || '',
        lastName: nameParts.slice(1).join(' ') || '',
        email: agent.email || '',
        whatsapp: agent.whatsapp || '',
      });
      setSubdomainInput(agent.subdomain || '');
    }
  }, [agent]);

  const handleSubdomainChange = (val: string) => {
    const cleaned = val.toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 30);
    setSubdomainInput(cleaned);
    if (subdomainDebounceRef.current) clearTimeout(subdomainDebounceRef.current);
    subdomainDebounceRef.current = setTimeout(() => {
      if (cleaned.length >= 2) setSubdomainCheckValue(cleaned);
      else setSubdomainCheckValue('');
    }, 500);
  };

  const handleSubdomainSave = async () => {
    if (!subdomainInput || subdomainInput.length < 2) {
      toast.error('Subdomain must be at least 2 characters.');
      return;
    }
    if (subdomainCheck && !subdomainCheck.isAvailable && subdomainInput !== agent?.subdomain) {
      toast.error('This subdomain is already taken.');
      return;
    }
    try {
      const formData = new FormData();
      formData.append('subdomain', subdomainInput);
      await completeOnboarding(formData).unwrap();
      const marketplaceDomain = (import.meta as any).env.VITE_MARKETPLACE_DOMAIN || 'localhost:5174';
      toast.success(`Marketplace URL set! Visit: ${subdomainInput}.${marketplaceDomain}`);
    } catch (err: any) {
      toast.error(err?.data?.message || 'Failed to save subdomain.');
    }
  };

  const isSubdomainAvailable = !subdomainCheckValue || !subdomainCheck
    ? null
    : subdomainInput === agent?.subdomain
    ? true
    : subdomainCheck.isAvailable;

  // Handlers
  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const fullName = `${profileForm.firstName.trim()} ${profileForm.lastName.trim()}`.trim();
      if (!fullName || !profileForm.email) {
         toast.error("Name and Email are required");
         return;
      }
      await updateProfile({
        name: fullName,
        email: profileForm.email,
        whatsapp: profileForm.whatsapp,
      }).unwrap();
      toast.success('Profile updated successfully!');
    } catch (error: any) {
      toast.error(error?.data?.message || 'Failed to update profile.');
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (otpSent) {
      if (!otp) return toast.error("Please enter the 6-digit OTP sent to your email.");
      if (!passwordForm.newPassword) return toast.error("Please enter your new password.");
      
      try {
        const res = await resetPassword({ email: agent.email, otp, password: passwordForm.newPassword }).unwrap();
        toast.success(res.message || "Password updated successfully with OTP!");
        setPasswordForm({ currentPassword: '', newPassword: '' });
        setOtp("");
        setOtpSent(false);
      } catch (err: any) {
        toast.error(err.data?.message || 'Failed to verify OTP or reset password.');
      }
      return; // Stop execution here for OTP flow
    }

    try {
      if (!passwordForm.currentPassword || !passwordForm.newPassword) {
         toast.error("Please provide both current and new password");
         return;
      }
      await updatePassword({
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword,
      }).unwrap();
      toast.success('Password updated successfully!');
      setPasswordForm({ currentPassword: '', newPassword: '' });
    } catch (error: any) {
      toast.error(error?.data?.message || 'Failed to update password.');
    }
  };

  // Loading state handling
  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  // Error missing data handling
  if (!agent) {
    return <div className="p-6 text-center text-red-500 font-medium">Failed to load profile data. Please refresh.</div>;
  }

  const getInitials = () => {
    if (!agent?.name) return 'O';
    return agent.name.split(' ').map((n: string) => n[0]).join('').substring(0, 2).toUpperCase();
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-gray-900">My Profile</h1>
        <p className="text-gray-600 mt-2">Manage your account settings and view purchase history</p>
      </div>

      {/* Tabs */}
      <div className="border-b border-gray-200">
        <nav className="flex gap-8">
          {['Agent Details', 'Purchase History', 'Verification & KYC'].map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`pb-4 px-1 border-b-2 font-medium text-sm transition-colors ${
                activeTab === tab
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              {tab}
            </button>
          ))}
        </nav>
      </div>

      {/* Tab Content */}
      <div className="mt-6">
        {activeTab === 'Agent Details' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Left Column: Profile Card */}
            <div className="col-span-1 space-y-6">
              <div className="bg-white/80 backdrop-blur-sm rounded-2xl border border-gray-200/50 shadow-sm p-6 flex flex-col items-center text-center">
                <div className="w-24 h-24 bg-gradient-to-tr from-blue-500 to-purple-500 rounded-full flex items-center justify-center text-white text-3xl font-bold shadow-lg mb-4">
                  {getInitials()}
                </div>
                <h2 className="text-xl font-bold text-gray-900">{agent.name || 'Agent Name'}</h2>
                <p className="text-sm text-gray-500 mb-4">{agent.email}</p>
                
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-green-100 text-green-700 mb-6">
                  <Shield className="w-3.5 h-3.5" /> Verified Agent
                </span>

                <div className="w-full border-t border-gray-100 pt-6 grid grid-cols-2 gap-4">
                  <div className="flex flex-col items-center">
                    <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center mb-2">
                      <TrendingUp className="w-5 h-5" />
                    </div>
                    <span className="text-2xl font-bold text-gray-900">{agent.leadsCount !== undefined ? agent.leadsCount : 0}</span>
                    <span className="text-xs text-gray-500 font-medium tracking-wide uppercase">Leads</span>
                  </div>
                  <div className="flex flex-col items-center">
                    <div className="w-10 h-10 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center mb-2">
                      <Package className="w-5 h-5" />
                    </div>
                    <span className="text-2xl font-bold text-gray-900">{agent.packagesCount !== undefined ? agent.packagesCount : 0}</span>
                    <span className="text-xs text-gray-500 font-medium tracking-wide uppercase">Packages</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column: Settings Form */}
            <div className="col-span-1 lg:col-span-2 space-y-6">
              <div className="bg-white/80 backdrop-blur-sm rounded-2xl border border-gray-200/50 shadow-sm overflow-hidden">
                <div className="p-6 border-b border-gray-100 flex items-center gap-3">
                  <div className="p-2 bg-blue-50 text-blue-600 rounded-lg">
                    <User className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900">Personal Information</h3>
                    <p className="text-xs text-gray-500">Update your account details</p>
                  </div>
                </div>
                <form onSubmit={handleProfileSubmit} className="p-6 space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <label className="block text-sm font-semibold text-gray-700 mb-2">First Name</label>
                      <Input 
                        type="text" 
                        value={profileForm.firstName}
                        onChange={(e) => setProfileForm({...profileForm, firstName: e.target.value})}
                        className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all h-auto" 
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-gray-700 mb-2">Last Name</label>
                      <Input 
                        type="text" 
                        value={profileForm.lastName}
                        onChange={(e) => setProfileForm({...profileForm, lastName: e.target.value})}
                        className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all h-auto" 
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-gray-700 mb-2">Email Address</label>
                      <Input 
                        type="email" 
                        value={profileForm.email}
                        onChange={(e) => setProfileForm({...profileForm, email: e.target.value})}
                        className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all h-auto" 
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-gray-700 mb-2">Phone Number</label>
                      <Input 
                        type="tel" 
                        value={profileForm.whatsapp}
                        onChange={(e) => setProfileForm({...profileForm, whatsapp: e.target.value})}
                        className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all h-auto" 
                      />
                    </div>
                  </div>
                  <div className="flex justify-end pt-4">
                    <button 
                      type="submit"
                      disabled={isUpdatingProfile}
                      className="inline-flex items-center gap-2 px-6 py-2.5 bg-blue-600 text-white font-medium rounded-xl hover:bg-blue-700 transition-colors shadow-sm disabled:opacity-70 disabled:cursor-not-allowed"
                    >
                      {isUpdatingProfile ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                      {isUpdatingProfile ? 'Saving...' : 'Save Changes'}
                    </button>
                  </div>
                </form>
              </div>

              {/* Marketplace URL Card */}
              <div className="bg-white/80 backdrop-blur-sm rounded-2xl border border-gray-200/50 shadow-sm overflow-hidden">
                <div className="p-6 border-b border-gray-100 flex items-center gap-3">
                  <div className="p-2 bg-green-50 text-green-600 rounded-lg">
                    <Globe className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900">My Marketplace URL</h3>
                    <p className="text-xs text-gray-500">This is the URL your customers will visit to see your packages</p>
                  </div>
                </div>
                <div className="p-6 space-y-4">
                  {/* Current URL display */}
                  {agent?.subdomain && (
                    <a
                      href={`http://${agent.subdomain}.${(import.meta as any).env.VITE_MARKETPLACE_DOMAIN || 'localhost:5174'}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-2 px-4 py-3 bg-green-50 border border-green-200 rounded-xl text-green-700 font-medium text-sm hover:bg-green-100 transition-colors"
                    >
                      <ExternalLink className="w-4 h-4 flex-shrink-0" />
                      {agent.subdomain}.${(import.meta as any).env.VITE_MARKETPLACE_DOMAIN || 'localhost:5174'}
                    </a>
                  )}

                  {/* Input */}
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">Subdomain</label>
                    <div className="flex items-center gap-2">
                      <div className="relative flex-1">
                        <Input
                          type="text"
                          value={subdomainInput}
                          onChange={e => handleSubdomainChange(e.target.value)}
                          placeholder="e.g. trigrowtech"
                          className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-green-500 focus:border-transparent transition-all h-auto"
                        />
                        {subdomainInput.length >= 2 && (
                          <div className={`absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold ${
                            isSubdomainAvailable === true ? 'text-green-600' :
                            isSubdomainAvailable === false ? 'text-red-500' : 'text-gray-400'
                          }`}>
                            {isSubdomainAvailable === true ? '✓ Available' :
                             isSubdomainAvailable === false ? '✗ Taken' : 'Checking...'}
                          </div>
                        )}
                      </div>
                      <span className="text-gray-400 text-sm whitespace-nowrap">.${(import.meta as any).env.VITE_MARKETPLACE_DOMAIN || 'localhost:5174'}</span>
                    </div>
                    <p className="text-xs text-gray-400 mt-1.5 pl-1">Only lowercase letters, numbers, and hyphens allowed</p>
                  </div>

                  <div className="flex justify-end">
                    <button
                      onClick={handleSubdomainSave}
                      disabled={isSavingSubdomain || (isSubdomainAvailable === false && subdomainInput !== agent?.subdomain)}
                      className="inline-flex items-center gap-2 px-5 py-2.5 bg-green-600 text-white font-medium rounded-xl hover:bg-green-700 transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed text-sm"
                    >
                      {isSavingSubdomain ? <Loader2 className="w-4 h-4 animate-spin" /> : <Globe className="w-4 h-4" />}
                      {isSavingSubdomain ? 'Saving...' : 'Save Marketplace URL'}
                    </button>
                  </div>
                </div>
              </div>
              </div>
            </div>

            {/* Security block moved outside the grid for full width */}
            <div className="bg-white/80 backdrop-blur-sm rounded-2xl border border-gray-200/50 shadow-sm overflow-hidden">
              <div className="p-6 border-b border-gray-100 flex items-center gap-3">
                <div className="p-2 bg-purple-50 text-purple-600 rounded-lg">
                  <Shield className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-gray-900">Security</h3>
                  <p className="text-xs text-gray-500">Manage your password</p>
                </div>
              </div>
              <form onSubmit={handlePasswordSubmit} className="p-6 space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label className="block text-sm font-semibold text-gray-700">Current Password</label>
                      <button 
                        type="button" 
                        disabled={isForgotLoading || otpSent}
                        onClick={async () => {
                          try {
                            const res = await forgotPassword({ email: agent.email }).unwrap();
                            toast.success(res.message || `OTP sent to ${agent.email}`);
                            setOtpSent(true);
                          } catch (err: any) {
                            toast.error(err.data?.message || 'Failed to send OTP email');
                          }
                        }}
                        className={`text-xs font-medium transition-colors ${otpSent ? 'text-green-600' : 'text-blue-600 hover:text-blue-800 disabled:opacity-50'}`}
                      >
                        {isForgotLoading ? 'Sending...' : otpSent ? 'OTP Sent!' : 'Forgot password?'}
                      </button>
                    </div>
                    {otpSent ? (
                      <div>
                        <Input 
                          type="text" 
                          value={otp}
                          onChange={(e) => setOtp(e.target.value)}
                          placeholder="Enter 6-digit OTP" 
                          maxLength={6}
                          className="w-full px-4 py-3 bg-green-50 border border-green-200 rounded-xl focus:ring-2 focus:ring-green-500 focus:border-transparent transition-all h-auto placeholder:text-green-300 font-semibold" 
                        />
                        <p className="text-[10px] text-gray-500 mt-1 pl-1">Check your inbox for the OTP</p>
                      </div>
                    ) : (
                      <Input 
                        type="password" 
                        value={passwordForm.currentPassword}
                        onChange={(e) => setPasswordForm({...passwordForm, currentPassword: e.target.value})}
                        placeholder="••••••••" 
                        className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all h-auto" 
                      />
                    )}
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">New Password</label>
                    <Input 
                      type="password" 
                      value={passwordForm.newPassword}
                      onChange={(e) => setPasswordForm({...passwordForm, newPassword: e.target.value})}
                      placeholder="••••••••" 
                      className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all h-auto" 
                    />
                  </div>
                </div>
                <div className="flex justify-end pt-4">
                  <button 
                    type="submit"
                    disabled={isUpdatingPassword || isResettingPassword}
                    className={`inline-flex items-center gap-2 px-6 py-2.5 font-medium rounded-xl transition-colors disabled:opacity-70 disabled:cursor-not-allowed ${otpSent ? 'bg-green-600 text-white hover:bg-green-700' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}
                  >
                    {(isUpdatingPassword || isResettingPassword) ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                    {otpSent ? (isResettingPassword ? 'Verifying...' : 'Verify OTP & Reset') : (isUpdatingPassword ? 'Updating...' : 'Update Password')}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {activeTab === 'Purchase History' && (
          (() => {
            const isTrial = agent.planType === 'trial' || !agent.planType;
            let planName = isTrial ? 'Free Trial Plan' : 'Active Plan';
            if (agent.planType === 'monthly') planName = 'Monthly Pro Plan';
            if (agent.planType === '6_months') planName = '6 Months Pro Plan';
            if (agent.planType === 'yearly') planName = 'Yearly Pro Plan';
            if (agent.planType === 'lifetime') planName = 'Lifetime Super Plan';
            
            let expiryDate = agent.planExpiry;
            if (isTrial) expiryDate = agent.trialEndsAt || new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
            
            const formattedExpiry = new Date(expiryDate || Date.now()).toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' });
            
            // Calculate total real spent from approved payments, with fallback to agent record
            const approvedSpent = myPayments
              .filter((p: any) => p.status === 'approved')
              .reduce((acc: number, p: any) => acc + (p.amount || 0), 0);
            const totalSpent = approvedSpent > 0 ? approvedSpent : (agent.totalSpent || 0);

            const planDisplayNames: Record<string, string> = {
              'trial': 'Free Trial (7 Days)',
              'monthly': 'Monthly Plan',
              '6_months': '6 Months Plan',
              'yearly': 'Yearly Plan',
              'lifetime': 'Lifetime Access',
            };

            return (
              <div className="space-y-6">
                {/* Plan Overview Hero Banner */}
                <div className="bg-gradient-to-br from-blue-600 to-purple-600 rounded-2xl shadow-lg p-6 sm:p-8 text-white flex flex-col sm:flex-row justify-between items-start sm:items-center gap-6">
                  <div>
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-white/20 rounded-full text-xs font-semibold backdrop-blur-md mb-4 border border-white/20">
                      <Activity className="w-3.5 h-3.5" /> {isTrial ? 'Trial Active' : 'Active Subscription'}
                    </span>
                    <h2 className="text-3xl font-bold mb-1">{planName}</h2>
                    <div className="flex items-center gap-2 text-blue-100 text-sm">
                      <Clock className="w-4 h-4" /> {isTrial ? 'Trial ends on:' : 'Plan active until:'} {formattedExpiry}
                    </div>
                  </div>
                  
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4">
                    <div className="bg-white/10 rounded-xl p-4 border border-white/20 backdrop-blur-md min-w-[160px] text-center sm:text-left">
                      <p className="text-blue-100 text-xs font-semibold tracking-wide uppercase mb-1">Total Spent</p>
                      <div className="text-3xl font-bold flex items-end justify-center sm:justify-start gap-1">
                        <span className="text-xl opacity-80">₹</span>{totalSpent.toLocaleString('en-IN')}
                      </div>
                    </div>
                    
                    <button
                      onClick={() => navigate('/pricing')}
                      className="px-5 py-3 bg-white text-purple-700 font-semibold rounded-xl hover:bg-blue-50 transition-colors shadow-md flex items-center justify-center gap-2 text-sm"
                    >
                      <span>Upgrade Plan</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Real Payment & Verification History Table */}
                <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
                  <div className="p-6 border-b border-gray-100 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
                        <Receipt className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="text-lg font-bold text-gray-900">Payment History & Verification Requests</h3>
                        <p className="text-xs text-gray-500 mt-0.5">Real-time status of all manual UPI payments and subscriptions</p>
                      </div>
                    </div>
                    <span className="text-xs font-semibold px-2.5 py-1 bg-gray-100 text-gray-700 rounded-lg">
                      {myPayments.length} {myPayments.length === 1 ? 'Record' : 'Records'}
                    </span>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left">
                      <thead className="bg-gray-50 text-gray-500 font-medium text-xs uppercase">
                        <tr>
                          <th className="px-6 py-4">Date & Time</th>
                          <th className="px-6 py-4">Plan</th>
                          <th className="px-6 py-4">Amount</th>
                          <th className="px-6 py-4">UTR / Reference</th>
                          <th className="px-6 py-4">Verification Status</th>
                          <th className="px-6 py-4">Admin Remarks</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {myPayments.length > 0 ? (
                          myPayments.map((p: any) => {
                            const statusColors: Record<string, { bg: string; text: string; label: string; icon: any }> = {
                              pending: { bg: 'bg-amber-100 border-amber-200 text-amber-800', text: 'text-amber-800', label: 'Under Review', icon: Clock },
                              approved: { bg: 'bg-green-100 border-green-200 text-green-800', text: 'text-green-800', label: 'Approved & Active', icon: CheckCircle },
                              rejected: { bg: 'bg-red-100 border-red-200 text-red-800', text: 'text-red-800', label: 'Rejected', icon: AlertCircle },
                            };
                            const currentStatus = statusColors[p.status] || { bg: 'bg-gray-100 border-gray-200 text-gray-700', label: p.status, icon: Clock };
                            const StatusIcon = currentStatus.icon;

                            return (
                              <tr key={p._id || p.utrNumber} className="hover:bg-gray-50/50 transition-colors">
                                <td className="px-6 py-4 text-gray-600 text-xs font-medium whitespace-nowrap">
                                  {new Date(p.createdAt).toLocaleString('en-US', {
                                    month: 'short',
                                    day: 'numeric',
                                    year: 'numeric',
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}
                                </td>
                                <td className="px-6 py-4 font-semibold text-gray-900 whitespace-nowrap">
                                  {planDisplayNames[p.planType] || p.planType}
                                </td>
                                <td className="px-6 py-4 font-mono font-bold text-gray-900 whitespace-nowrap">
                                  ₹{p.amount?.toLocaleString('en-IN')}
                                </td>
                                <td className="px-6 py-4 font-mono text-xs text-gray-700 whitespace-nowrap">
                                  <span className="bg-gray-100 px-2 py-1 rounded border border-gray-200 font-bold">
                                    {p.utrNumber}
                                  </span>
                                </td>
                                <td className="px-6 py-4 whitespace-nowrap">
                                  <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${currentStatus.bg}`}>
                                    <StatusIcon className="w-3.5 h-3.5" />
                                    {currentStatus.label}
                                  </span>
                                </td>
                                <td className="px-6 py-4 text-xs text-gray-600 max-w-xs truncate">
                                  {p.status === 'rejected' ? (
                                    <span className="text-red-600 font-medium">{p.rejectionReason || 'UTR not verified'}</span>
                                  ) : p.status === 'approved' ? (
                                    <span className="text-green-600 font-medium">Verified by SuperAdmin</span>
                                  ) : (
                                    <span className="text-gray-400 italic">Pending verification queue</span>
                                  )}
                                </td>
                              </tr>
                            );
                          })
                        ) : (
                          <tr>
                            <td colSpan={6} className="px-6 py-12 text-center">
                              <div className="max-w-sm mx-auto flex flex-col items-center">
                                <div className="w-12 h-12 bg-gray-100 text-gray-400 rounded-full flex items-center justify-center mb-3">
                                  <Receipt className="w-6 h-6" />
                                </div>
                                <p className="text-gray-900 font-semibold mb-1">No payment requests yet</p>
                                <p className="text-xs text-gray-500 mb-4">When you upgrade or submit a UPI payment proof, it will appear here with live verification status.</p>
                                <button
                                  onClick={() => navigate('/pricing')}
                                  className="px-4 py-2 bg-gradient-to-r from-blue-600 to-purple-600 text-white text-xs font-semibold rounded-xl hover:shadow-md transition-all flex items-center gap-1.5"
                                >
                                  <span>View Plans & Pricing</span>
                                  <ArrowRight className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            );
          })()
        )}

        {activeTab === 'Verification & KYC' && (
          <div className="space-y-6">
            {/* Status Header Banner */}
            {kyc.status === 'approved' && (
              <div className="bg-gradient-to-r from-green-600 to-emerald-600 rounded-2xl shadow-lg p-6 sm:p-8 text-white flex flex-col sm:flex-row justify-between items-start sm:items-center gap-6">
                <div>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-white/20 rounded-full text-xs font-semibold backdrop-blur-md mb-4 border border-white/20">
                    <Shield className="w-3.5 h-3.5" /> Verified Global Agent
                  </span>
                  <h2 className="text-3xl font-bold mb-1">Your Account is Verified</h2>
                  <div className="flex items-center gap-2 text-green-100 text-sm">
                    <CheckCircle className="w-4 h-4" /> This badge is displayed on your public travel website.
                  </div>
                </div>
              </div>
            )}

            {kyc.status === 'pending' && (
              <div className="bg-gradient-to-r from-amber-600 to-orange-600 rounded-2xl shadow-lg p-6 sm:p-8 text-white flex flex-col sm:flex-row justify-between items-start sm:items-center gap-6">
                <div>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-white/20 rounded-full text-xs font-semibold backdrop-blur-md mb-4 border border-white/20">
                    <Clock className="w-3.5 h-3.5" /> Under Review
                  </span>
                  <h2 className="text-3xl font-bold mb-1">KYC Under Verification</h2>
                  <div className="flex items-center gap-2 text-amber-100 text-sm">
                    <Clock className="w-4 h-4" /> Your documents are currently being reviewed by the SuperAdmin team.
                  </div>
                </div>
              </div>
            )}

            {kyc.status === 'rejected' && (
              <div className="bg-gradient-to-r from-rose-600 to-red-600 rounded-2xl shadow-lg p-6 sm:p-8 text-white flex flex-col sm:flex-row justify-between items-start sm:items-center gap-6">
                <div>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-white/20 rounded-full text-xs font-semibold backdrop-blur-md mb-4 border border-white/20">
                    <AlertCircle className="w-3.5 h-3.5" /> Action Required
                  </span>
                  <h2 className="text-3xl font-bold mb-1">KYC Verification Rejected</h2>
                  <div className="flex items-center gap-2 text-red-100 text-sm mt-1">
                    <span>Reason: <strong>{kyc.rejectedReason || 'Submitted documents were invalid or unreadable.'}</strong></span>
                  </div>
                  <p className="text-xs text-red-100 mt-2">Please upload updated documents below and click &quot;Submit for Verification&quot; again.</p>
                </div>
              </div>
            )}

            {(!kyc.status || kyc.status === 'not_submitted') && (
              <div className="bg-gradient-to-r from-blue-600 to-indigo-600 rounded-2xl shadow-lg p-6 sm:p-8 text-white flex flex-col sm:flex-row justify-between items-start sm:items-center gap-6">
                <div>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-white/20 rounded-full text-xs font-semibold backdrop-blur-md mb-4 border border-white/20">
                    <Shield className="w-3.5 h-3.5" /> Verification Pending
                  </span>
                  <h2 className="text-3xl font-bold mb-1">Verify Your Agency</h2>
                  <div className="flex items-center gap-2 text-blue-100 text-sm">
                    <span>Upload your GST, PAN, or Aadhaar to get the &quot;Verified Global Agent&quot; badge.</span>
                  </div>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Document Status */}
              <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
                <div className="p-6 border-b border-gray-100">
                  <h3 className="text-lg font-semibold text-gray-900">Your Documents</h3>
                  <p className="text-xs text-gray-500 mt-1">Status of uploaded business and identity documents</p>
                </div>
                <div className="p-6 space-y-4">
                  {[
                    { label: 'Business Registration / GST', doc: kyc.gst },
                    { label: 'Director PAN Card', doc: kyc.pan },
                    { label: 'Director Aadhaar Card', doc: kyc.aadhar },
                    { label: 'Business Proof / Certificate', doc: kyc.business },
                  ].map((item, idx) => {
                    const isUploaded = !!item.doc?.url;
                    const apiBase = 'http://localhost:5000';
                    const fullUrl = item.doc?.url ? (item.doc.url.startsWith('http') ? item.doc.url : `${apiBase}${item.doc.url}`) : '#';

                    return (
                      <div key={idx} className="flex items-center justify-between p-4 bg-gray-50 rounded-xl border border-gray-100">
                        <div className="flex items-center gap-3 w-full">
                          <div className={`w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 ${
                            isUploaded ? 'bg-green-100 text-green-600' : 'bg-gray-100 text-gray-400'
                          }`}>
                            <FileText className="w-5 h-5" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="font-semibold text-gray-900 text-sm truncate">{item.label}</p>
                            <p className="text-xs text-gray-500 mt-0.5 truncate">
                              {isUploaded ? (item.doc.fileName || 'Uploaded') : 'Not uploaded yet'}
                            </p>
                          </div>
                          {isUploaded ? (
                            <div className="flex items-center gap-2 flex-shrink-0">
                              <a
                                href={fullUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="text-xs font-semibold text-blue-600 hover:text-blue-800 flex items-center gap-1 bg-blue-50 px-2 py-1 rounded-lg"
                              >
                                View <ExternalLink className="w-3 h-3" />
                              </a>
                              <CheckCircle className="w-5 h-5 text-green-500" />
                            </div>
                          ) : (
                            <span className="text-xs text-gray-400 flex-shrink-0">Required</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* KYC Update Form */}
              <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
                <div className="p-6 border-b border-gray-100">
                  <h3 className="text-lg font-semibold text-gray-900">Upload KYC Documents</h3>
                  <p className="text-xs text-gray-500 mt-1">Upload PDF, JPG, or PNG files (max 10MB)</p>
                </div>
                <div className="p-6">
                  {/* Select Document Type */}
                  <div className="mb-4 space-y-2">
                    <label className="block text-sm font-semibold text-gray-700">Document Type to Upload</label>
                    <Select value={selectedDocType} onValueChange={(val) => setSelectedDocType(val)}>
                      <SelectTrigger className="w-full h-[48px] bg-gray-50 border-gray-200 rounded-xl text-sm px-4">
                        <SelectValue placeholder="Select document type..." />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="gst">Business Registration / GST</SelectItem>
                        <SelectItem value="pan">Director PAN Card</SelectItem>
                        <SelectItem value="aadhar">Director Aadhaar Card</SelectItem>
                        <SelectItem value="business">Business Proof / Affiliation</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Upload Dropzone */}
                  <label className="flex flex-col items-center justify-center gap-3 w-full h-44 border-2 border-dashed border-gray-200 rounded-xl cursor-pointer hover:border-blue-400 hover:bg-blue-50/50 transition-colors relative">
                    <div className="w-12 h-12 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center">
                      {isUploadingKyc ? <Loader2 className="w-6 h-6 animate-spin" /> : <UploadCloud className="w-6 h-6" />}
                    </div>
                    <div className="text-center px-4">
                      <span className="text-sm font-semibold text-gray-900">
                        {isUploadingKyc ? 'Uploading document...' : 'Click to select & upload file'}
                      </span>
                      <p className="text-xs text-gray-400 mt-1">PDF, JPG or PNG (max. 10MB)</p>
                    </div>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".pdf,image/png,image/jpeg,image/webp"
                      onChange={handleKycFileUpload}
                      disabled={isUploadingKyc}
                      className="hidden"
                    />
                  </label>

                  {/* Submit Button */}
                  <button
                    onClick={handleKycSubmit}
                    disabled={isSubmittingKyc || kyc.status === 'approved' || kyc.status === 'pending'}
                    className={`w-full mt-5 px-4 py-3 text-white font-medium rounded-xl flex items-center justify-center gap-2 transition-colors ${
                      kyc.status === 'approved'
                        ? 'bg-green-600 cursor-not-allowed opacity-90'
                        : kyc.status === 'pending'
                        ? 'bg-amber-600 cursor-not-allowed opacity-90'
                        : 'bg-blue-600 hover:bg-blue-700'
                    }`}
                  >
                    {isSubmittingKyc ? (
                      <>
                        <Loader2 className="w-5 h-5 animate-spin" />
                        Submitting for Verification...
                      </>
                    ) : kyc.status === 'approved' ? (
                      <>
                        <CheckCircle className="w-5 h-5" />
                        Account Verified
                      </>
                    ) : kyc.status === 'pending' ? (
                      <>
                        <Clock className="w-5 h-5" />
                        Submitted & Under Review
                      </>
                    ) : (
                      'Submit for Verification'
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
