import { useState, useEffect } from "react";
import { FileText, Download, CheckCircle, XCircle, Eye, Loader2, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { Modal } from "./Modal";
import { saFetch } from "../api";

interface KycDocument {
  uploaded: boolean;
  url: string;
  fileName: string;
}

interface AgentKycItem {
  id: string;
  name: string;
  email: string;
  phone?: string;
  submittedDate: string;
  status: "Pending" | "Approved" | "Rejected" | "Not Submitted";
  rejectedReason?: string;
  documents: {
    pan: KycDocument;
    aadhar: KycDocument;
    gst: KycDocument;
    business: KycDocument;
  };
}

export function KYC() {
  const [activeCategory, setActiveCategory] = useState<"agents" | "operators">("agents");
  const [selectedDocument, setSelectedDocument] = useState<string | null>(null);
  const [showApproveModal, setShowApproveModal] = useState(false);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [agentDocuments, setAgentDocuments] = useState<AgentKycItem[]>([]);

  const operatorDocuments: AgentKycItem[] = [
    {
      id: "op_1",
      name: "Demo Operator 1",
      email: "demo1@example.com",
      submittedDate: "-",
      status: "Not Submitted",
      documents: {
        pan: { uploaded: false, url: "", fileName: "" },
        aadhar: { uploaded: false, url: "", fileName: "" },
        gst: { uploaded: false, url: "", fileName: "" },
        business: { uploaded: false, url: "", fileName: "" }
      }
    },
  ];

  const fetchKycList = async () => {
    try {
      setLoading(true);
      const res = await saFetch("/api/sa/kyc");
      if (res.success && Array.isArray(res.data)) {
        setAgentDocuments(res.data);
      }
    } catch (err) {
      console.error("[FETCH KYC ERROR]", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchKycList();
  }, []);

  const currentData = activeCategory === "agents" ? agentDocuments : operatorDocuments;
  const selectedItem = currentData.find(d => d.id === selectedDocument);

  const getStatusColor = (status: string) => {
    if (status === "Pending") return "bg-[#fef3c7] text-[#92400e]";
    if (status === "Approved") return "bg-[#d1fae5] text-[#065f46]";
    if (status === "Rejected") return "bg-[#fee2e2] text-[#991b1b]";
    return "bg-[#f1f5f9] text-[#64748b]";
  };

  const handleApprove = async () => {
    if (!selectedDocument) return;
    try {
      setSubmitting(true);
      const res = await saFetch(`/api/sa/kyc/${selectedDocument}/approve`, {
        method: "PUT",
      });
      setShowApproveModal(false);
      setSelectedDocument(null);
      toast.success(res.message || "KYC approved successfully!");
      await fetchKycList();
    } catch (err: any) {
      toast.error(err.message || "Failed to approve KYC");
    } finally {
      setSubmitting(false);
    }
  };

  const handleReject = async () => {
    if (!selectedDocument) return;
    try {
      setSubmitting(true);
      const res = await saFetch(`/api/sa/kyc/${selectedDocument}/reject`, {
        method: "PUT",
        body: JSON.stringify({ reason: rejectReason }),
      });
      setRejectReason("");
      setShowRejectModal(false);
      setSelectedDocument(null);
      toast.success(res.message || "KYC marked as rejected.");
      await fetchKycList();
    } catch (err: any) {
      toast.error(err.message || "Failed to reject KYC");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="p-6 max-w-[1440px] mx-auto">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-[#1e293b]" style={{ fontSize: '24px', fontWeight: 600 }}>KYC Documents</h1>
        <button
          onClick={fetchKycList}
          disabled={loading}
          className="px-3 py-1.5 text-xs font-medium text-[#2563eb] border border-[#2563eb] rounded-lg hover:bg-blue-50 transition-colors"
        >
          {loading ? "Refreshing..." : "Refresh"}
        </button>
      </div>

      {/* Category Tabs */}
      <div className="bg-white border border-[#e2e8f0] rounded-lg mb-4">
        <div className="border-b border-[#e2e8f0] px-4">
          <div className="flex gap-1">
            <button
              onClick={() => {
                setActiveCategory("agents");
                setSelectedDocument(null);
              }}
              className={`px-4 py-3 border-b-2 transition-colors ${
                activeCategory === "agents"
                  ? "border-[#2563eb] text-[#2563eb]"
                  : "border-transparent text-[#64748b] hover:text-[#1e293b]"
              }`}
              style={{ fontSize: '14px', fontWeight: 500 }}
            >
              Agents ({agentDocuments.length})
            </button>
            <button
              onClick={() => {
                setActiveCategory("operators");
                setSelectedDocument(null);
              }}
              className={`px-4 py-3 border-b-2 transition-colors ${
                activeCategory === "operators"
                  ? "border-[#2563eb] text-[#2563eb]"
                  : "border-transparent text-[#64748b] hover:text-[#1e293b]"
              }`}
              style={{ fontSize: '14px', fontWeight: 500 }}
            >
              Operators (Coming Soon)
            </button>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="bg-white border border-[#e2e8f0] rounded-lg p-12 text-center text-[#64748b] flex flex-col items-center justify-center gap-3">
          <Loader2 className="w-8 h-8 animate-spin text-[#2563eb]" />
          <p style={{ fontSize: '14px' }}>Loading KYC submissions from database...</p>
        </div>
      ) : !selectedDocument ? (
        <div className="bg-white border border-[#e2e8f0] rounded-lg overflow-hidden">
          <table className="w-full">
            <thead className="bg-[#f0f4fa] border-b border-[#e2e8f0]">
              <tr>
                <th className="text-left px-4 py-3 text-[#64748b]" style={{ fontSize: '12px', fontWeight: 600 }}>NAME</th>
                <th className="text-left px-4 py-3 text-[#64748b]" style={{ fontSize: '12px', fontWeight: 600 }}>EMAIL</th>
                <th className="text-left px-4 py-3 text-[#64748b]" style={{ fontSize: '12px', fontWeight: 600 }}>SUBMITTED DATE</th>
                <th className="text-left px-4 py-3 text-[#64748b]" style={{ fontSize: '12px', fontWeight: 600 }}>STATUS</th>
                <th className="text-left px-4 py-3 text-[#64748b]" style={{ fontSize: '12px', fontWeight: 600 }}>DOCUMENTS</th>
                <th className="text-left px-4 py-3 text-[#64748b]" style={{ fontSize: '12px', fontWeight: 600 }}>ACTION</th>
              </tr>
            </thead>
            <tbody>
              {currentData.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-8 text-[#64748b]" style={{ fontSize: '14px' }}>
                    No KYC submissions found.
                  </td>
                </tr>
              ) : (
                currentData.map((item, idx) => {
                  const uploadedCount = Object.values(item.documents).filter(d => d.uploaded).length;
                  const totalDocs = Object.values(item.documents).length;

                  return (
                    <tr key={item.id} className={idx % 2 === 1 ? 'bg-[#f0f4fa]' : ''}>
                      <td className="px-4 py-3 text-[#1e293b]" style={{ fontSize: '14px', fontWeight: 500 }}>{item.name}</td>
                      <td className="px-4 py-3 text-[#64748b]" style={{ fontSize: '13px' }}>{item.email}</td>
                      <td className="px-4 py-3 text-[#64748b]" style={{ fontSize: '13px' }}>{item.submittedDate}</td>
                      <td className="px-4 py-3">
                        <span className={`inline-block px-2.5 py-1 rounded-full ${getStatusColor(item.status)}`} style={{ fontSize: '12px', fontWeight: 500 }}>
                          {item.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-[#64748b]" style={{ fontSize: '13px' }}>
                        {uploadedCount}/{totalDocs} uploaded
                      </td>
                      <td className="px-4 py-3">
                        <button
                          onClick={() => setSelectedDocument(item.id)}
                          className="px-3 py-1.5 bg-[#2563eb] text-white rounded hover:bg-[#1d4ed8] transition-colors flex items-center gap-1"
                          style={{ fontSize: '13px' }}
                        >
                          <Eye size={14} />
                          Review KYC
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="bg-white border border-[#e2e8f0] rounded-lg">
          <div className="p-6 border-b border-[#e2e8f0]">
            <button
              onClick={() => setSelectedDocument(null)}
              className="text-[#2563eb] hover:text-[#1d4ed8] mb-4 flex items-center gap-1"
              style={{ fontSize: '14px' }}
            >
              ← Back to List
            </button>
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-[#1e293b] mb-1" style={{ fontSize: '20px', fontWeight: 600 }}>{selectedItem?.name}</h2>
                <p className="text-[#64748b]" style={{ fontSize: '14px' }}>{selectedItem?.email} · Phone: {selectedItem?.phone || 'N/A'}</p>
              </div>
              <span className={`inline-block px-3 py-1.5 rounded-full ${getStatusColor(selectedItem?.status || "")}`} style={{ fontSize: '13px', fontWeight: 500 }}>
                {selectedItem?.status}
              </span>
            </div>
            {selectedItem?.rejectedReason && (
              <div className="mt-3 p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
                <strong>Rejection Reason:</strong> {selectedItem.rejectedReason}
              </div>
            )}
          </div>

          <div className="p-6">
            <h3 className="text-[#1e293b] mb-4" style={{ fontSize: '16px', fontWeight: 600 }}>Submitted Documents</h3>
            <div className="grid grid-cols-2 gap-4 mb-6">
              <DocumentCard title="PAN Card" document={selectedItem?.documents.pan} />
              <DocumentCard title="Aadhar Card" document={selectedItem?.documents.aadhar} />
              <DocumentCard title="GST Certificate" document={selectedItem?.documents.gst} />
              <DocumentCard title="Business Proof" document={selectedItem?.documents.business} />
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => setShowApproveModal(true)}
                disabled={selectedItem?.status === "Approved"}
                className={`px-6 py-2.5 text-white rounded-lg transition-colors flex items-center gap-2 ${
                  selectedItem?.status === "Approved"
                    ? "bg-[#16a34a]/50 cursor-not-allowed"
                    : "bg-[#16a34a] hover:bg-[#15803d]"
                }`}
                style={{ fontSize: '14px', fontWeight: 500 }}
              >
                <CheckCircle size={16} />
                {selectedItem?.status === "Approved" ? "KYC Already Approved" : "Approve KYC"}
              </button>
              <button
                onClick={() => setShowRejectModal(true)}
                className="px-6 py-2.5 border-2 border-[#dc2626] text-[#dc2626] rounded-lg hover:bg-[#fef2f2] transition-colors flex items-center gap-2"
                style={{ fontSize: '14px', fontWeight: 500 }}
              >
                <XCircle size={16} />
                Reject KYC
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modals */}
      <Modal isOpen={showApproveModal} onClose={() => setShowApproveModal(false)} title="Approve KYC" size="sm">
        <div className="space-y-4">
          <p className="text-[#64748b]" style={{ fontSize: '14px' }}>
            Are you sure you want to approve KYC documents for <strong>{selectedItem?.name}</strong>? This will activate their &quot;Verified Global Agent&quot; badge.
          </p>
          <div className="flex gap-3">
            <button
              onClick={handleApprove}
              disabled={submitting}
              className="flex-1 px-4 py-2.5 bg-[#16a34a] text-white rounded-lg hover:bg-[#15803d] transition-colors flex items-center justify-center gap-2"
              style={{ fontSize: '14px', fontWeight: 500 }}
            >
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
              {submitting ? "Approving..." : "Confirm Approval"}
            </button>
            <button
              onClick={() => setShowApproveModal(false)}
              disabled={submitting}
              className="flex-1 px-4 py-2.5 border border-[#e2e8f0] text-[#64748b] rounded-lg hover:bg-[#f0f4fa] transition-colors"
              style={{ fontSize: '14px', fontWeight: 500 }}
            >
              Cancel
            </button>
          </div>
        </div>
      </Modal>

      <Modal isOpen={showRejectModal} onClose={() => setShowRejectModal(false)} title="Reject KYC" size="sm">
        <div className="space-y-4">
          <div>
            <label className="block text-[#1e293b] mb-2" style={{ fontSize: '14px', fontWeight: 500 }}>
              Rejection Reason
            </label>
            <textarea
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="e.g. GST certificate is expired or blurred..."
              rows={4}
              className="w-full px-4 py-2.5 border border-[#e2e8f0] rounded-lg focus:outline-none focus:border-[#2563eb] resize-none"
              style={{ fontSize: '14px' }}
            />
          </div>
          <div className="flex gap-3">
            <button
              onClick={handleReject}
              disabled={submitting}
              className="flex-1 px-4 py-2.5 bg-[#dc2626] text-white rounded-lg hover:bg-[#b91c1c] transition-colors flex items-center justify-center gap-2"
              style={{ fontSize: '14px', fontWeight: 500 }}
            >
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
              {submitting ? "Rejecting..." : "Confirm Rejection"}
            </button>
            <button
              onClick={() => {
                setRejectReason("");
                setShowRejectModal(false);
              }}
              disabled={submitting}
              className="flex-1 px-4 py-2.5 border border-[#e2e8f0] text-[#64748b] rounded-lg hover:bg-[#f0f4fa] transition-colors"
              style={{ fontSize: '14px', fontWeight: 500 }}
            >
              Cancel
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

function DocumentCard({ title, document }: { title: string; document?: KycDocument }) {
  const apiBase = "http://localhost:5000";
  const fileUrl = document?.url ? (document.url.startsWith("http") ? document.url : `${apiBase}${document.url}`) : "";

  return (
    <div className="border border-[#e2e8f0] rounded-lg p-4 bg-white">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <FileText size={18} className="text-[#64748b]" />
          <span className="text-[#1e293b]" style={{ fontSize: '14px', fontWeight: 500 }}>{title}</span>
        </div>
        {document?.uploaded ? (
          <CheckCircle size={18} className="text-[#16a34a]" />
        ) : (
          <XCircle size={18} className="text-[#94a3b8]" />
        )}
      </div>
      {document?.uploaded ? (
        <div className="space-y-2">
          <div className="text-[#64748b] text-xs truncate" title={document.fileName}>{document.fileName}</div>
          <a
            href={fileUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-[#2563eb] hover:text-[#1d4ed8] text-xs font-semibold bg-blue-50 px-2.5 py-1.5 rounded-md"
          >
            <ExternalLink size={13} />
            View Document
          </a>
        </div>
      ) : (
        <div className="text-[#94a3b8]" style={{ fontSize: '13px' }}>Not uploaded</div>
      )}
    </div>
  );
}
