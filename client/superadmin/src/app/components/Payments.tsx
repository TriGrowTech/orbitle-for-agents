import { useState, useEffect } from "react";
import { Search, Calendar, CheckCircle, XCircle, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { saFetch } from "../api";
import { Modal } from "./Modal";

interface PaymentRecord {
  id: string;
  agentId: string;
  agent: string;
  email: string;
  phone: string;
  amount: string;
  rawAmount: number;
  plan: string;
  planKey: string;
  status: "Success" | "Pending" | "Failed";
  gateway: string;
  txnId: string;
  rejectionReason?: string;
  date: string;
}

export function Payments() {
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [loading, setLoading] = useState(true);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [selectedPayment, setSelectedPayment] = useState<PaymentRecord | null>(null);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [submittingAction, setSubmittingAction] = useState(false);

  const fetchPayments = async () => {
    try {
      setLoading(true);
      const res = await saFetch("/api/sa/payments");
      if (res.success && Array.isArray(res.data)) {
        setPayments(res.data);
      }
    } catch (err) {
      console.error("[FETCH PAYMENTS ERROR]", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPayments();
  }, []);

  const handleApprove = async (paymentId: string) => {
    try {
      setSubmittingAction(true);
      const res = await saFetch(`/api/sa/payments/${paymentId}/approve`, {
        method: "PUT",
      });
      toast.success(res.message || "Payment approved and agent plan activated!");
      await fetchPayments();
    } catch (err: any) {
      toast.error(err.message || "Failed to approve payment");
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleReject = async () => {
    if (!selectedPayment) return;
    try {
      setSubmittingAction(true);
      const res = await saFetch(`/api/sa/payments/${selectedPayment.id}/reject`, {
        method: "PUT",
        body: JSON.stringify({ reason: rejectReason }),
      });
      toast.success(res.message || "Payment rejected.");
      setShowRejectModal(false);
      setSelectedPayment(null);
      setRejectReason("");
      await fetchPayments();
    } catch (err: any) {
      toast.error(err.message || "Failed to reject payment");
    } finally {
      setSubmittingAction(false);
    }
  };

  const filteredPayments = payments.filter((payment) => {
    const matchesStatus =
      statusFilter === "all" || payment.status.toLowerCase() === statusFilter;
    const matchesSearch =
      payment.agent.toLowerCase().includes(searchQuery.toLowerCase()) ||
      payment.txnId.toLowerCase().includes(searchQuery.toLowerCase()) ||
      payment.email.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesStatus && matchesSearch;
  });

  const totalRevenue =
    "₹" +
    filteredPayments
      .filter((p) => p.status === "Success")
      .reduce((sum, p) => sum + (p.rawAmount || 0), 0)
      .toLocaleString("en-IN");

  const getStatusColor = (status: string) => {
    if (status === "Success") return "bg-[#d1fae5] text-[#065f46]";
    if (status === "Pending") return "bg-[#fef3c7] text-[#92400e]";
    return "bg-[#fee2e2] text-[#991b1b]";
  };

  return (
    <div className="p-6 max-w-[1440px] mx-auto">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-[#1e293b]" style={{ fontSize: "24px", fontWeight: 600 }}>
          Payments &amp; Transactions
        </h1>
        <button
          onClick={fetchPayments}
          disabled={loading}
          className="px-3 py-1.5 text-xs font-medium text-[#2563eb] border border-[#2563eb] rounded-lg hover:bg-blue-50 transition-colors"
        >
          {loading ? "Refreshing..." : "Refresh"}
        </button>
      </div>

      {/* Summary Card */}
      <div className="bg-white border border-[#e2e8f0] rounded-lg p-4 mb-4">
        <div className="text-[#64748b] mb-1" style={{ fontSize: "12px" }}>
          Total Verified Revenue
        </div>
        <div className="text-[#2563eb]" style={{ fontSize: "32px", fontWeight: 600 }}>
          {totalRevenue}
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-[#e2e8f0] rounded-lg p-4 mb-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
          <div className="relative">
            <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 text-[#64748b]" size={16} />
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-[#e2e8f0] rounded-lg focus:outline-none focus:border-[#2563eb]"
              style={{ fontSize: "14px" }}
            />
          </div>
          <div className="relative">
            <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 text-[#64748b]" size={16} />
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-[#e2e8f0] rounded-lg focus:outline-none focus:border-[#2563eb]"
              style={{ fontSize: "14px" }}
            />
          </div>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[#64748b]" size={16} />
            <input
              type="text"
              placeholder="Search by agent, email or UTR..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-[#e2e8f0] rounded-lg focus:outline-none focus:border-[#2563eb]"
              style={{ fontSize: "14px" }}
            />
          </div>
        </div>

        <div className="flex gap-2">
          {["all", "success", "pending", "failed"].map((filter) => (
            <button
              key={filter}
              onClick={() => setStatusFilter(filter)}
              className={`px-4 py-2 rounded-lg transition-colors ${
                statusFilter === filter
                  ? "bg-[#2563eb] text-white"
                  : "bg-[#f0f4fa] text-[#64748b] hover:bg-[#e2e8f0]"
              }`}
              style={{ fontSize: "14px", fontWeight: 500 }}
            >
              {filter.charAt(0).toUpperCase() + filter.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      {loading ? (
        <div className="bg-white border border-[#e2e8f0] rounded-lg p-12 text-center text-[#64748b] flex flex-col items-center justify-center gap-3">
          <Loader2 className="w-8 h-8 animate-spin text-[#2563eb]" />
          <p style={{ fontSize: "14px" }}>Loading payment records...</p>
        </div>
      ) : (
        <div className="bg-white border border-[#e2e8f0] rounded-lg overflow-hidden">
          <table className="w-full">
            <thead className="bg-[#f0f4fa] border-b border-[#e2e8f0]">
              <tr>
                <th className="text-left px-4 py-3 text-[#64748b]" style={{ fontSize: "12px", fontWeight: 600 }}>AGENT</th>
                <th className="text-left px-4 py-3 text-[#64748b]" style={{ fontSize: "12px", fontWeight: 600 }}>AMOUNT</th>
                <th className="text-left px-4 py-3 text-[#64748b]" style={{ fontSize: "12px", fontWeight: 600 }}>PLAN</th>
                <th className="text-left px-4 py-3 text-[#64748b]" style={{ fontSize: "12px", fontWeight: 600 }}>STATUS</th>
                <th className="text-left px-4 py-3 text-[#64748b]" style={{ fontSize: "12px", fontWeight: 600 }}>METHOD</th>
                <th className="text-left px-4 py-3 text-[#64748b]" style={{ fontSize: "12px", fontWeight: 600 }}>UTR / REF NUMBER</th>
                <th className="text-left px-4 py-3 text-[#64748b]" style={{ fontSize: "12px", fontWeight: 600 }}>DATE</th>
                <th className="text-left px-4 py-3 text-[#64748b]" style={{ fontSize: "12px", fontWeight: 600 }}>ACTION</th>
              </tr>
            </thead>
            <tbody>
              {filteredPayments.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center py-8 text-[#64748b]" style={{ fontSize: "14px" }}>
                    No payment records found.
                  </td>
                </tr>
              ) : (
                filteredPayments.map((payment, idx) => (
                  <tr key={payment.id} className={idx % 2 === 1 ? "bg-[#f0f4fa]" : ""}>
                    <td className="px-4 py-3">
                      <div className="text-[#1e293b]" style={{ fontSize: "14px", fontWeight: 500 }}>{payment.agent}</div>
                      <div className="text-[#64748b] text-xs">{payment.email}</div>
                    </td>
                    <td className="px-4 py-3 text-[#2563eb]" style={{ fontSize: "14px", fontWeight: 600 }}>{payment.amount}</td>
                    <td className="px-4 py-3 text-[#64748b]" style={{ fontSize: "13px" }}>{payment.plan}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-block px-2.5 py-1 rounded-full ${getStatusColor(payment.status)}`} style={{ fontSize: "12px", fontWeight: 500 }}>
                        {payment.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-[#64748b]" style={{ fontSize: "13px" }}>{payment.gateway}</td>
                    <td className="px-4 py-3 text-[#64748b]" style={{ fontSize: "12px", fontFamily: "monospace" }}>{payment.txnId}</td>
                    <td className="px-4 py-3 text-[#64748b]" style={{ fontSize: "13px" }}>{payment.date}</td>
                    <td className="px-4 py-3">
                      {payment.status === "Pending" ? (
                        <div className="flex gap-2">
                          <button
                            onClick={() => handleApprove(payment.id)}
                            disabled={submittingAction}
                            className="px-2.5 py-1 bg-[#16a34a] text-white rounded hover:bg-[#15803d] text-xs font-medium flex items-center gap-1 transition-colors"
                          >
                            <CheckCircle size={13} />
                            Approve
                          </button>
                          <button
                            onClick={() => {
                              setSelectedPayment(payment);
                              setShowRejectModal(true);
                            }}
                            disabled={submittingAction}
                            className="px-2.5 py-1 bg-red-50 text-red-600 border border-red-200 rounded hover:bg-red-100 text-xs font-medium flex items-center gap-1 transition-colors"
                          >
                            <XCircle size={13} />
                            Reject
                          </button>
                        </div>
                      ) : payment.status === "Success" ? (
                        <span className="text-xs text-green-700 font-medium">Activated</span>
                      ) : (
                        <span className="text-xs text-red-600 font-medium">Rejected</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Reject Modal */}
      <Modal isOpen={showRejectModal} onClose={() => setShowRejectModal(false)} title="Reject Payment Proof" size="sm">
        <div className="space-y-4">
          <p className="text-[#64748b] text-sm">
            Reject payment proof for <strong>{selectedPayment?.agent}</strong> ({selectedPayment?.amount}).
          </p>
          <div>
            <label className="block text-[#1e293b] mb-1.5 text-xs font-semibold">Rejection Reason</label>
            <textarea
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="e.g. UTR number not found in bank statement..."
              rows={3}
              className="w-full px-3 py-2 border border-[#e2e8f0] rounded-lg text-sm focus:outline-none focus:border-[#2563eb] resize-none"
            />
          </div>
          <div className="flex gap-3">
            <button
              onClick={handleReject}
              disabled={submittingAction}
              className="flex-1 px-4 py-2 bg-[#dc2626] text-white rounded-lg hover:bg-[#b91c1c] text-sm font-medium"
            >
              {submittingAction ? "Rejecting..." : "Confirm Reject"}
            </button>
            <button
              onClick={() => setShowRejectModal(false)}
              disabled={submittingAction}
              className="flex-1 px-4 py-2 border border-[#e2e8f0] text-[#64748b] rounded-lg hover:bg-gray-50 text-sm font-medium"
            >
              Cancel
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
