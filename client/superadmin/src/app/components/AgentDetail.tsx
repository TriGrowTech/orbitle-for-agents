import { useNavigate, useParams } from "react-router";
import { ArrowLeft, Loader2, ExternalLink, Globe, LayoutDashboard } from "lucide-react";
import { Modal } from "./Modal";
import { useState, useEffect } from "react";
import { saFetch } from "../api";
import { toast } from "sonner";

interface AgentDetailData {
  id: string;
  name: string;
  email: string;
  phone: string;
  agency: string;
  subdomain: string;
  joined: string;
  status: "Trial" | "Paid" | "Expired";
  trialEnd: string;
  planType: string;
  planExpiry: string;
}

export function AgentDetail() {
  const navigate = useNavigate();
  const { id } = useParams();
  const [showExtendTrialModal, setShowExtendTrialModal] = useState(false);
  const [showActivatePlanModal, setShowActivatePlanModal] = useState(false);
  const [showDeactivateModal, setShowDeactivateModal] = useState(false);
  const [showNotificationModal, setShowNotificationModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  
  const [agent, setAgent] = useState<AgentDetailData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [extendDays, setExtendDays] = useState("7");
  const [selectedPlan, setSelectedPlan] = useState("yearly");
  const [notificationTitle, setNotificationTitle] = useState("Notice from SuperAdmin");
  const [notificationType, setNotificationType] = useState("required_action");
  const [notificationMessage, setNotificationMessage] = useState("");

  useEffect(() => {
    if (id) {
      loadAgentDetail();
    }
  }, [id]);

  async function loadAgentDetail() {
    setLoading(true);
    setError("");
    try {
      const res = await saFetch(`/api/sa/agents/${id}`);
      if (res.success) {
        setAgent(res.data);
      } else {
        setError(res.message || "Failed to load agent details");
      }
    } catch (err: any) {
      setError(err.message || "An error occurred while loading agent details");
    } finally {
      setLoading(false);
    }
  }

  const handleExtendTrial = async () => {
    if (!extendDays || isNaN(Number(extendDays))) {
      toast.error("Please enter a valid number of days");
      return;
    }
    setSubmitting(true);
    try {
      const res = await saFetch(`/api/sa/agents/${id}/extend-trial`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ days: parseInt(extendDays) })
      });
      if (res.success) {
        setShowExtendTrialModal(false);
        toast.success(res.message || `Trial extended by ${extendDays} days!`);
        loadAgentDetail();
      } else {
        toast.error(res.message || "Failed to extend trial");
      }
    } catch (err: any) {
      toast.error(err.message || "An error occurred while extending trial");
    } finally {
      setSubmitting(false);
    }
  };

  const handleActivatePlan = async () => {
    setSubmitting(true);
    try {
      const res = await saFetch(`/api/sa/agents/${id}/activate-plan`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan: selectedPlan })
      });
      if (res.success) {
        setShowActivatePlanModal(false);
        toast.success(res.message || "Plan activated successfully!");
        loadAgentDetail();
      } else {
        toast.error(res.message || "Failed to activate plan");
      }
    } catch (err: any) {
      toast.error(err.message || "An error occurred while activating plan");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeactivate = async () => {
    setSubmitting(true);
    try {
      const res = await saFetch(`/api/sa/agents/${id}/deactivate`, {
        method: "PUT"
      });
      if (res.success) {
        setShowDeactivateModal(false);
        const newStatus = res.isActive ? "active" : "deactivated";
        toast.success(`Agent is now ${newStatus}!`);
        loadAgentDetail();
      } else {
        toast.error(res.message || "Failed to toggle agent status");
      }
    } catch (err: any) {
      toast.error(err.message || "An error occurred");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendNotification = async () => {
    if (!notificationMessage.trim()) {
      toast.error("Please enter a message");
      return;
    }
    setSubmitting(true);
    try {
      const res = await saFetch("/api/sa/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          agentId: id,
          type: notificationType,
          title: notificationTitle.trim() || "Notice from SuperAdmin",
          message: notificationMessage.trim()
        })
      });
      if (res.success) {
        setNotificationMessage("");
        setShowNotificationModal(false);
        toast.success("Notification delivered to agent's bell icon!");
      } else {
        toast.error(res.message || "Failed to send notification");
      }
    } catch (err: any) {
      toast.error(err.message || "An error occurred");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteAgent = async () => {
    setSubmitting(true);
    try {
      const res = await saFetch(`/api/sa/agents/${id}`, {
        method: "DELETE"
      });
      if (res.success) {
        setShowDeleteModal(false);
        toast.success("Agent permanently deleted");
        navigate("/agents");
      } else {
        toast.error(res.message || "Failed to delete agent");
      }
    } catch (err: any) {
      toast.error(err.message || "An error occurred");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="w-8 h-8 animate-spin text-[#2563eb]" />
      </div>
    );
  }

  if (error || !agent) {
    return (
      <div className="p-6 max-w-[1440px] mx-auto">
        <button
          onClick={() => navigate("/agents")}
          className="flex items-center gap-2 text-[#64748b] hover:text-[#1e293b] mb-4"
          style={{ fontSize: '14px' }}
        >
          <ArrowLeft size={16} />
          Back to Agents
        </button>
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-red-700">
          {error || "Agent not found"}
        </div>
      </div>
    );
  }

  const payments = [
    { date: agent.joined, amount: agent.planType === "trial" ? "₹0" : "₹2,499", plan: agent.planType.toUpperCase(), status: "Active", gateway: "UPI", txnId: "UPI" + agent.id.slice(-8).toUpperCase() },
  ];

  const planDisplayMap: Record<string, string> = {
    trial: "Free Trial",
    monthly: "Monthly Plan",
    "6_months": "6 Months Pro",
    yearly: "Yearly Pro",
    lifetime: "Lifetime Super Plan",
  };

  return (
    <div className="p-6 max-w-[1440px] mx-auto">
      <button
        onClick={() => navigate("/agents")}
        className="flex items-center gap-2 text-[#64748b] hover:text-[#1e293b] mb-4"
        style={{ fontSize: '14px' }}
      >
        <ArrowLeft size={16} />
        Back to Agents
      </button>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-[#1e293b]" style={{ fontSize: '24px', fontWeight: 600 }}>{agent.name}</h1>
          <p className="text-[#64748b] text-sm mt-0.5">{agent.agency} &bull; {agent.email}</p>
        </div>

        {/* Live Portal Launch Buttons */}
        <div className="flex gap-2">
          <button
            onClick={() => window.open("http://localhost:5173", "_blank")}
            className="px-3.5 py-2 bg-[#f0f4fa] hover:bg-[#e2e8f0] text-[#1e293b] rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors"
            title="Open Agent Dashboard in new tab"
          >
            <LayoutDashboard size={14} className="text-[#2563eb]" />
            <span>Open Dashboard</span>
            <ExternalLink size={12} className="text-gray-400" />
          </button>
          <button
            onClick={() => window.open("http://localhost:5174", "_blank")}
            className="px-3.5 py-2 bg-[#eff6ff] hover:bg-[#dbeafe] text-[#2563eb] rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors border border-blue-200"
            title="Visit live travel marketplace website"
          >
            <Globe size={14} />
            <span>Visit Storefront</span>
            <ExternalLink size={12} className="text-[#2563eb]" />
          </button>
        </div>
      </div>

      {/* Profile Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        {/* Profile Info */}
        <div className="bg-white border border-[#e2e8f0] rounded-lg p-6 shadow-sm">
          <h3 className="text-[#1e293b] mb-4" style={{ fontSize: '16px', fontWeight: 600 }}>Profile Information</h3>
          <div className="space-y-3">
            <div>
              <div className="text-[#64748b] mb-1" style={{ fontSize: '12px' }}>Name</div>
              <div className="text-[#1e293b]" style={{ fontSize: '14px', fontWeight: 500 }}>{agent.name}</div>
            </div>
            <div>
              <div className="text-[#64748b] mb-1" style={{ fontSize: '12px' }}>Email</div>
              <div className="text-[#1e293b]" style={{ fontSize: '14px', fontWeight: 500 }}>{agent.email}</div>
            </div>
            <div>
              <div className="text-[#64748b] mb-1" style={{ fontSize: '12px' }}>Phone</div>
              <div className="text-[#1e293b]" style={{ fontSize: '14px', fontWeight: 500 }}>{agent.phone || "-"}</div>
            </div>
            <div>
              <div className="text-[#64748b] mb-1" style={{ fontSize: '12px' }}>Agency Name</div>
              <div className="text-[#1e293b]" style={{ fontSize: '14px', fontWeight: 500 }}>{agent.agency}</div>
            </div>
            <div>
              <div className="text-[#64748b] mb-1" style={{ fontSize: '12px' }}>Subdomain</div>
              <div className="text-[#2563eb] font-mono" style={{ fontSize: '14px', fontWeight: 500 }}>{agent.subdomain}.orbitle.in</div>
            </div>
            <div>
              <div className="text-[#64748b] mb-1" style={{ fontSize: '12px' }}>Joined Date</div>
              <div className="text-[#1e293b]" style={{ fontSize: '14px', fontWeight: 500 }}>{agent.joined}</div>
            </div>
          </div>
        </div>

        {/* Status */}
        <div className="bg-white border border-[#e2e8f0] rounded-lg p-6 shadow-sm">
          <h3 className="text-[#1e293b] mb-4" style={{ fontSize: '16px', fontWeight: 600 }}>Subscription & Status</h3>
          <div className="space-y-4">
            <div>
              <div className="text-[#64748b] mb-2" style={{ fontSize: '12px' }}>Current Status</div>
              <span className={`inline-block px-3 py-1.5 rounded-full ${
                agent.status === "Trial" ? "bg-[#dbeafe] text-[#1e40af]" :
                agent.status === "Paid" ? "bg-[#d1fae5] text-[#065f46]" :
                "bg-[#fee2e2] text-[#991b1b]"
              }`} style={{ fontSize: '14px', fontWeight: 500 }}>
                {agent.status}
              </span>
            </div>
            <div>
              <div className="text-[#64748b] mb-1" style={{ fontSize: '12px' }}>Active Plan</div>
              <div className="text-[#1e293b] font-semibold" style={{ fontSize: '14px' }}>
                {planDisplayMap[agent.planType] || agent.planType}
              </div>
            </div>
            {agent.planType === "trial" ? (
              <div>
                <div className="text-[#64748b] mb-1" style={{ fontSize: '12px' }}>Trial End Date</div>
                <div className="text-[#1e293b] font-mono" style={{ fontSize: '14px', fontWeight: 500 }}>{agent.trialEnd}</div>
              </div>
            ) : (
              <div>
                <div className="text-[#64748b] mb-1" style={{ fontSize: '12px' }}>Plan Expiry Date</div>
                <div className="text-[#1e293b] font-mono" style={{ fontSize: '14px', fontWeight: 500 }}>{agent.planExpiry || "Lifetime Access"}</div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="bg-white border border-[#e2e8f0] rounded-lg p-6 mb-6 shadow-sm">
        <h3 className="text-[#1e293b] mb-4" style={{ fontSize: '16px', fontWeight: 600 }}>Actions & Operations</h3>
        <div className="flex flex-wrap gap-3">
          <button
            onClick={() => setShowExtendTrialModal(true)}
            className="px-4 py-2 bg-[#2563eb] text-white rounded-lg hover:bg-[#1d4ed8] transition-colors shadow-sm"
            style={{ fontSize: '14px', fontWeight: 500 }}
          >
            Extend Trial
          </button>
          <button
            onClick={() => setShowActivatePlanModal(true)}
            className="px-4 py-2 bg-[#16a34a] text-white rounded-lg hover:bg-[#15803d] transition-colors shadow-sm"
            style={{ fontSize: '14px', fontWeight: 500 }}
          >
            Activate Plan
          </button>
          <button
            onClick={() => setShowDeactivateModal(true)}
            className="px-4 py-2 bg-[#f97316] text-white rounded-lg hover:bg-[#ea580c] transition-colors shadow-sm"
            style={{ fontSize: '14px', fontWeight: 500 }}
          >
            Toggle Active State
          </button>
          <button
            onClick={() => setShowNotificationModal(true)}
            className="px-4 py-2 border-2 border-[#2563eb] text-[#2563eb] rounded-lg hover:bg-[#eff6ff] transition-colors font-medium"
            style={{ fontSize: '14px' }}
          >
            Send Notification
          </button>
          <button
            onClick={() => setShowDeleteModal(true)}
            className="px-4 py-2 border-2 border-[#dc2626] text-[#dc2626] rounded-lg hover:bg-[#fef2f2] transition-colors font-medium"
            style={{ fontSize: '14px' }}
          >
            Delete Agent
          </button>
        </div>
      </div>

      {/* Payment History */}
      <div className="bg-white border border-[#e2e8f0] rounded-lg shadow-sm overflow-hidden">
        <div className="p-4 border-b border-[#e2e8f0] bg-gray-50/50">
          <h3 className="text-[#1e293b]" style={{ fontSize: '16px', fontWeight: 600 }}>Payment & Subscription History</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-[#f0f4fa] border-b border-[#e2e8f0]">
              <tr>
                <th className="text-left px-4 py-3 text-[#64748b]" style={{ fontSize: '12px', fontWeight: 600 }}>DATE</th>
                <th className="text-left px-4 py-3 text-[#64748b]" style={{ fontSize: '12px', fontWeight: 600 }}>AMOUNT</th>
                <th className="text-left px-4 py-3 text-[#64748b]" style={{ fontSize: '12px', fontWeight: 600 }}>PLAN</th>
                <th className="text-left px-4 py-3 text-[#64748b]" style={{ fontSize: '12px', fontWeight: 600 }}>STATUS</th>
                <th className="text-left px-4 py-3 text-[#64748b]" style={{ fontSize: '12px', fontWeight: 600 }}>GATEWAY</th>
                <th className="text-left px-4 py-3 text-[#64748b]" style={{ fontSize: '12px', fontWeight: 600 }}>TXN ID</th>
              </tr>
            </thead>
            <tbody>
              {payments.map((payment, idx) => (
                <tr key={idx} className="hover:bg-gray-50/50 transition-colors">
                  <td className="px-4 py-3 text-[#64748b]" style={{ fontSize: '13px' }}>{payment.date}</td>
                  <td className="px-4 py-3 text-[#1e293b] font-mono" style={{ fontSize: '14px', fontWeight: 500 }}>{payment.amount}</td>
                  <td className="px-4 py-3 text-[#64748b]" style={{ fontSize: '13px' }}>{payment.plan}</td>
                  <td className="px-4 py-3">
                    <span className="inline-block px-2.5 py-1 rounded-full bg-[#d1fae5] text-[#065f46] text-xs font-semibold">
                      {payment.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-[#64748b]" style={{ fontSize: '13px' }}>{payment.gateway}</td>
                  <td className="px-4 py-3 text-[#64748b] font-mono text-xs">{payment.txnId}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modals */}
      {/* 1. Extend Trial Modal */}
      <Modal isOpen={showExtendTrialModal} onClose={() => setShowExtendTrialModal(false)} title="Extend Trial Period" size="sm">
        <div className="space-y-4">
          <div>
            <label className="block text-[#1e293b] mb-2" style={{ fontSize: '14px', fontWeight: 500 }}>
              Extend trial by (number of days)
            </label>
            <input
              type="number"
              min="1"
              max="90"
              value={extendDays}
              onChange={(e) => setExtendDays(e.target.value)}
              className="w-full px-4 py-2.5 border border-[#e2e8f0] rounded-lg focus:outline-none focus:border-[#2563eb]"
              style={{ fontSize: '14px' }}
            />
            <p className="text-xs text-gray-500 mt-1.5">
              The agent's trial countdown will immediately extend and a notification will be delivered to their bell icon.
            </p>
          </div>
          <div className="flex gap-3 pt-2">
            <button
              onClick={handleExtendTrial}
              disabled={submitting}
              className="flex-1 px-4 py-2.5 bg-[#2563eb] text-white rounded-lg hover:bg-[#1d4ed8] disabled:bg-gray-400 transition-colors font-medium"
              style={{ fontSize: '14px' }}
            >
              {submitting ? "Confirming..." : "Confirm Extension"}
            </button>
            <button
              onClick={() => setShowExtendTrialModal(false)}
              className="flex-1 px-4 py-2.5 border border-[#e2e8f0] text-[#64748b] rounded-lg hover:bg-[#f0f4fa] transition-colors"
              style={{ fontSize: '14px' }}
            >
              Cancel
            </button>
          </div>
        </div>
      </Modal>

      {/* 2. Activate Plan Modal */}
      <Modal isOpen={showActivatePlanModal} onClose={() => setShowActivatePlanModal(false)} title="Activate Subscription Plan" size="sm">
        <div className="space-y-4">
          <div>
            <label className="block text-[#1e293b] mb-2" style={{ fontSize: '14px', fontWeight: 500 }}>
              Select Plan to Activate
            </label>
            <select
              value={selectedPlan}
              onChange={(e) => setSelectedPlan(e.target.value)}
              className="w-full px-4 py-2.5 border border-[#e2e8f0] rounded-lg focus:outline-none focus:border-[#2563eb]"
              style={{ fontSize: '14px' }}
            >
              <option value="monthly">Monthly Plan — ₹499/month</option>
              <option value="6_months">6 Months Pro — ₹2,499</option>
              <option value="yearly">Yearly Plan — ₹3,999</option>
              <option value="lifetime">Lifetime Access — ₹14,999 (No Expiry)</option>
            </select>
            <p className="text-xs text-gray-500 mt-1.5">
              Instantly activates the selected plan, updates expiry date, and notifies the agent.
            </p>
          </div>
          <div className="flex gap-3 pt-2">
            <button
              onClick={handleActivatePlan}
              disabled={submitting}
              className="flex-1 px-4 py-2.5 bg-[#16a34a] text-white rounded-lg hover:bg-[#15803d] disabled:bg-gray-400 transition-colors font-medium"
              style={{ fontSize: '14px' }}
            >
              {submitting ? "Activating..." : "Activate Now"}
            </button>
            <button
              onClick={() => setShowActivatePlanModal(false)}
              className="flex-1 px-4 py-2.5 border border-[#e2e8f0] text-[#64748b] rounded-lg hover:bg-[#f0f4fa] transition-colors"
              style={{ fontSize: '14px' }}
            >
              Cancel
            </button>
          </div>
        </div>
      </Modal>

      {/* 3. Toggle Deactivate Modal */}
      <Modal isOpen={showDeactivateModal} onClose={() => setShowDeactivateModal(false)} title="Toggle Agent Active State" size="sm">
        <div className="space-y-4">
          <p className="text-[#64748b] text-sm leading-relaxed">
            Are you sure you want to toggle <strong>{agent.name}</strong>'s active state? 
            If deactivated, their dashboard will immediately blur and show an Inactive Account lock modal, and their public storefront will go offline.
          </p>
          <div className="flex gap-3 pt-2">
            <button
              onClick={handleDeactivate}
              disabled={submitting}
              className="flex-1 px-4 py-2.5 bg-[#f97316] text-white rounded-lg hover:bg-[#ea580c] disabled:bg-gray-400 transition-colors font-medium"
              style={{ fontSize: '14px' }}
            >
              {submitting ? "Updating..." : "Confirm Toggle"}
            </button>
            <button
              onClick={() => setShowDeactivateModal(false)}
              className="flex-1 px-4 py-2.5 border border-[#e2e8f0] text-[#64748b] rounded-lg hover:bg-[#f0f4fa] transition-colors"
              style={{ fontSize: '14px' }}
            >
              Cancel
            </button>
          </div>
        </div>
      </Modal>

      {/* 4. Send Notification Modal */}
      <Modal isOpen={showNotificationModal} onClose={() => setShowNotificationModal(false)} title="Send Notification to Agent" size="md">
        <div className="space-y-4">
          <div>
            <label className="block text-[#1e293b] mb-1.5" style={{ fontSize: '14px', fontWeight: 500 }}>
              Notification Category
            </label>
            <select
              value={notificationType}
              onChange={(e) => setNotificationType(e.target.value)}
              className="w-full px-4 py-2.5 border border-[#e2e8f0] rounded-lg focus:outline-none focus:border-[#2563eb]"
              style={{ fontSize: '14px' }}
            >
              <option value="required_action">Required Action / Important Notice</option>
              <option value="offer">Special Offer / Promotion</option>
              <option value="trial_ending">Trial Ending Reminder</option>
              <option value="support_resolution">Support Desk Resolution</option>
            </select>
          </div>

          <div>
            <label className="block text-[#1e293b] mb-1.5" style={{ fontSize: '14px', fontWeight: 500 }}>
              Title
            </label>
            <input
              type="text"
              value={notificationTitle}
              onChange={(e) => setNotificationTitle(e.target.value)}
              className="w-full px-4 py-2.5 border border-[#e2e8f0] rounded-lg focus:outline-none focus:border-[#2563eb]"
              style={{ fontSize: '14px' }}
              placeholder="e.g. Account Update or Special Offer"
            />
          </div>

          <div>
            <label className="block text-[#1e293b] mb-1.5" style={{ fontSize: '14px', fontWeight: 500 }}>
              Message
            </label>
            <textarea
              value={notificationMessage}
              onChange={(e) => setNotificationMessage(e.target.value)}
              placeholder="Type your message to the agent here..."
              rows={4}
              className="w-full px-4 py-2.5 border border-[#e2e8f0] rounded-lg focus:outline-none focus:border-[#2563eb] resize-none"
              style={{ fontSize: '14px' }}
              disabled={submitting}
            />
            <p className="text-xs text-gray-400 mt-1">This message will immediately ring the bell icon in their dashboard header.</p>
          </div>

          <div className="flex gap-3 pt-2">
            <button
              onClick={handleSendNotification}
              disabled={submitting || !notificationMessage.trim()}
              className="flex-1 px-4 py-2.5 bg-[#2563eb] text-white rounded-lg hover:bg-[#1d4ed8] disabled:bg-gray-400 transition-colors font-medium"
              style={{ fontSize: '14px' }}
            >
              {submitting ? "Delivering..." : "Send Notification"}
            </button>
            <button
              onClick={() => {
                setNotificationMessage("");
                setShowNotificationModal(false);
              }}
              className="flex-1 px-4 py-2.5 border border-[#e2e8f0] text-[#64748b] rounded-lg hover:bg-[#f0f4fa] transition-colors"
              style={{ fontSize: '14px' }}
            >
              Cancel
            </button>
          </div>
        </div>
      </Modal>

      {/* 5. Delete Agent Modal */}
      <Modal isOpen={showDeleteModal} onClose={() => setShowDeleteModal(false)} title="Delete Agent Account" size="sm">
        <div className="space-y-4">
          <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-xs font-medium">
            ⚠️ Warning: This action cannot be undone!
          </div>
          <p className="text-[#64748b] text-sm">
            Are you sure you want to permanently delete <strong>{agent.name}</strong> ({agent.email})? 
            All packages, enquiries, configurations, and subdomain records will be removed.
          </p>
          <div className="flex gap-3 pt-2">
            <button
              onClick={handleDeleteAgent}
              disabled={submitting}
              className="flex-1 px-4 py-2.5 bg-[#dc2626] text-white rounded-lg hover:bg-[#b91c1c] disabled:bg-gray-400 transition-colors font-medium"
              style={{ fontSize: '14px' }}
            >
              {submitting ? "Deleting..." : "Delete Permanently"}
            </button>
            <button
              onClick={() => setShowDeleteModal(false)}
              className="flex-1 px-4 py-2.5 border border-[#e2e8f0] text-[#64748b] rounded-lg hover:bg-[#f0f4fa] transition-colors"
              style={{ fontSize: '14px' }}
            >
              Cancel
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
