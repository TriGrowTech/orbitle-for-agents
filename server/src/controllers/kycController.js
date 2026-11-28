import Agent from '../models/Agent.model.js';

/**
 * @desc    Get current agent's KYC status and uploaded documents
 * @route   GET /api/auth/kyc/status
 * @access  Private (Agent)
 */
export const getAgentKycStatus = async (req, res) => {
    try {
        const agent = await Agent.findById(req.agent.id).select('kyc name businessName email');
        if (!agent) {
            return res.status(404).json({ success: false, message: 'Agent not found' });
        }

        const kyc = agent.kyc || {
            status: 'not_submitted',
            pan: { url: '', fileName: '' },
            aadhar: { url: '', fileName: '' },
            gst: { url: '', fileName: '' },
            business: { url: '', fileName: '' }
        };

        res.status(200).json({
            success: true,
            kyc
        });
    } catch (err) {
        console.error('[GET KYC STATUS ERROR]', err);
        res.status(500).json({ success: false, message: 'Server error retrieving KYC status' });
    }
};

/**
 * @desc    Upload a single KYC document (PAN, Aadhar, GST, or Business Proof)
 * @route   POST /api/auth/kyc/upload
 * @access  Private (Agent)
 */
export const uploadAgentKycDoc = async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ success: false, message: 'Please select a document to upload.' });
        }

        const { docType } = req.body;
        const validTypes = ['pan', 'aadhar', 'gst', 'business'];
        if (!docType || !validTypes.includes(docType)) {
            return res.status(400).json({
                success: false,
                message: `Invalid document type. Allowed types: ${validTypes.join(', ')}`
            });
        }

        const agent = await Agent.findById(req.agent.id);
        if (!agent) {
            return res.status(404).json({ success: false, message: 'Agent not found' });
        }

        if (!agent.kyc) {
            agent.kyc = { status: 'not_submitted' };
        }

        const relativeUrl = `/uploads/kyc/${req.file.filename}`;
        agent.kyc[docType] = {
            url: relativeUrl,
            fileName: req.file.originalname,
            uploadedAt: new Date()
        };

        // If previously rejected, allow re-uploading and reset status to not_submitted until they click submit
        if (agent.kyc.status === 'rejected') {
            agent.kyc.status = 'not_submitted';
            agent.kyc.rejectedReason = '';
        }

        await agent.save();

        res.status(200).json({
            success: true,
            message: `${docType.toUpperCase()} document uploaded successfully.`,
            docType,
            document: agent.kyc[docType],
            kyc: agent.kyc
        });
    } catch (err) {
        console.error('[UPLOAD KYC DOC ERROR]', err);
        res.status(500).json({ success: false, message: err.message || 'Error uploading KYC document' });
    }
};

/**
 * @desc    Submit KYC documents for review
 * @route   POST /api/auth/kyc/submit
 * @access  Private (Agent)
 */
export const submitAgentKyc = async (req, res) => {
    try {
        const agent = await Agent.findById(req.agent.id);
        if (!agent) {
            return res.status(404).json({ success: false, message: 'Agent not found' });
        }

        if (!agent.kyc) {
            return res.status(400).json({ success: false, message: 'Please upload at least one document before submitting.' });
        }

        const hasUploadedAtLeastOne =
            agent.kyc.pan?.url ||
            agent.kyc.aadhar?.url ||
            agent.kyc.gst?.url ||
            agent.kyc.business?.url;

        if (!hasUploadedAtLeastOne) {
            return res.status(400).json({
                success: false,
                message: 'Please upload at least one document (PAN, Aadhaar, GST, or Business Proof) before submitting.'
            });
        }

        agent.kyc.status = 'pending';
        agent.kyc.submittedAt = new Date();
        agent.kyc.rejectedReason = '';

        await agent.save();

        res.status(200).json({
            success: true,
            message: 'KYC submitted successfully. SuperAdmin will review your verification within 24 hours.',
            kyc: agent.kyc
        });
    } catch (err) {
        console.error('[SUBMIT KYC ERROR]', err);
        res.status(500).json({ success: false, message: 'Failed to submit KYC verification' });
    }
};

/**
 * @desc    SuperAdmin: Get all agent KYC verification submissions
 * @route   GET /api/sa/kyc
 * @access  SuperAdmin
 */
export const saGetKycList = async (req, res) => {
    try {
        const agents = await Agent.find().sort({ 'kyc.submittedAt': -1, createdAt: -1 });

        const mappedAgents = agents.map(a => {
            const statusKey = a.kyc?.status || 'not_submitted';
            let formattedStatus = 'Not Submitted';
            if (statusKey === 'pending') formattedStatus = 'Pending';
            if (statusKey === 'approved') formattedStatus = 'Approved';
            if (statusKey === 'rejected') formattedStatus = 'Rejected';

            return {
                id: a._id.toString(),
                name: a.businessName || a.name,
                email: a.email,
                phone: a.whatsapp || '-',
                submittedDate: a.kyc?.submittedAt
                    ? new Date(a.kyc.submittedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
                    : '-',
                status: formattedStatus,
                rejectedReason: a.kyc?.rejectedReason || '',
                documents: {
                    pan: {
                        uploaded: !!a.kyc?.pan?.url,
                        url: a.kyc?.pan?.url || '',
                        fileName: a.kyc?.pan?.fileName || ''
                    },
                    aadhar: {
                        uploaded: !!a.kyc?.aadhar?.url,
                        url: a.kyc?.aadhar?.url || '',
                        fileName: a.kyc?.aadhar?.fileName || ''
                    },
                    gst: {
                        uploaded: !!a.kyc?.gst?.url,
                        url: a.kyc?.gst?.url || '',
                        fileName: a.kyc?.gst?.fileName || ''
                    },
                    business: {
                        uploaded: !!a.kyc?.business?.url,
                        url: a.kyc?.business?.url || '',
                        fileName: a.kyc?.business?.fileName || ''
                    }
                }
            };
        });

        const pendingCount = mappedAgents.filter(a => a.status === 'Pending').length;
        const approvedCount = mappedAgents.filter(a => a.status === 'Approved').length;
        const rejectedCount = mappedAgents.filter(a => a.status === 'Rejected').length;

        res.status(200).json({
            success: true,
            data: mappedAgents,
            counts: {
                total: mappedAgents.length,
                pending: pendingCount,
                approved: approvedCount,
                rejected: rejectedCount
            }
        });
    } catch (err) {
        console.error('[SA GET KYC ERROR]', err);
        res.status(500).json({ success: false, message: 'Failed to fetch KYC submissions' });
    }
};

/**
 * @desc    SuperAdmin: Approve an agent's KYC
 * @route   PUT /api/sa/kyc/:agentId/approve
 * @access  SuperAdmin
 */
export const saApproveKyc = async (req, res) => {
    try {
        const agent = await Agent.findById(req.params.agentId);
        if (!agent) {
            return res.status(404).json({ success: false, message: 'Agent not found' });
        }

        if (!agent.kyc) {
            agent.kyc = {};
        }

        agent.kyc.status = 'approved';
        agent.kyc.reviewedAt = new Date();
        agent.kyc.rejectedReason = '';

        await agent.save();

        res.status(200).json({
            success: true,
            message: `KYC approved for ${agent.businessName || agent.name}. Verification badge is now active.`,
            kyc: agent.kyc
        });
    } catch (err) {
        console.error('[SA APPROVE KYC ERROR]', err);
        res.status(500).json({ success: false, message: 'Failed to approve KYC' });
    }
};

/**
 * @desc    SuperAdmin: Reject an agent's KYC with a reason
 * @route   PUT /api/sa/kyc/:agentId/reject
 * @access  SuperAdmin
 */
export const saRejectKyc = async (req, res) => {
    try {
        const { reason } = req.body;
        const agent = await Agent.findById(req.params.agentId);
        if (!agent) {
            return res.status(404).json({ success: false, message: 'Agent not found' });
        }

        if (!agent.kyc) {
            agent.kyc = {};
        }

        agent.kyc.status = 'rejected';
        agent.kyc.rejectedReason = reason || 'Uploaded documents could not be verified.';
        agent.kyc.reviewedAt = new Date();

        await agent.save();

        res.status(200).json({
            success: true,
            message: `KYC rejected for ${agent.businessName || agent.name}. Rejection reason logged.`,
            kyc: agent.kyc
        });
    } catch (err) {
        console.error('[SA REJECT KYC ERROR]', err);
        res.status(500).json({ success: false, message: 'Failed to reject KYC' });
    }
};
