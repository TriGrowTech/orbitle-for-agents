import PaymentRequest from '../models/PaymentRequest.model.js';
import Agent from '../models/Agent.model.js';
import Notification from '../models/Notification.model.js';
import { getIO } from '../utils/socket.js';

const PLAN_AMOUNTS = {
    'monthly': 499,
    '6_months': 2499,
    'yearly': 3999,
    'lifetime': 14999
};

/**
 * @desc    Agent: Submit manual UPI payment proof (UTR / Ref number)
 * @route   POST /api/auth/payments/submit
 * @access  Private (Agent)
 */
export const submitPaymentProof = async (req, res) => {
    try {
        const { planType, utrNumber } = req.body;

        if (!planType || !utrNumber) {
            return res.status(400).json({ success: false, message: 'Plan type and UTR / Reference number are required.' });
        }

        const validPlans = ['monthly', '6_months', 'yearly', 'lifetime'];
        if (!validPlans.includes(planType)) {
            return res.status(400).json({ success: false, message: 'Invalid plan type selected.' });
        }

        const cleanUtr = utrNumber.trim();
        if (cleanUtr.length < 6) {
            return res.status(400).json({ success: false, message: 'Please provide a valid UTR / Reference number.' });
        }

        const amount = PLAN_AMOUNTS[planType] || 499;

        const paymentRequest = await PaymentRequest.create({
            agentId: req.agent.id,
            planType,
            amount,
            paymentMethod: 'UPI',
            utrNumber: cleanUtr,
            status: 'pending'
        });

        res.status(201).json({
            success: true,
            message: 'Payment proof submitted successfully! SuperAdmin will verify and activate your plan within 2-4 hours.',
            paymentRequest
        });
    } catch (err) {
        console.error('[SUBMIT PAYMENT ERROR]', err);
        res.status(500).json({ success: false, message: 'Failed to submit payment proof' });
    }
};

/**
 * @desc    Agent: Get their own payment requests history
 * @route   GET /api/auth/payments/my-requests
 * @access  Private (Agent)
 */
export const getMyPaymentRequests = async (req, res) => {
    try {
        const requests = await PaymentRequest.find({ agentId: req.agent.id }).sort({ createdAt: -1 });
        res.status(200).json({
            success: true,
            data: requests
        });
    } catch (err) {
        console.error('[GET MY PAYMENTS ERROR]', err);
        res.status(500).json({ success: false, message: 'Failed to fetch payment history' });
    }
};

/**
 * @desc    SuperAdmin: Get all payment requests & transactions
 * @route   GET /api/sa/payments
 * @access  SuperAdmin
 */
export const saGetPayments = async (req, res) => {
    try {
        const requests = await PaymentRequest.find()
            .populate('agentId', 'name businessName email whatsapp')
            .sort({ createdAt: -1 });

        const mappedPayments = requests.map(p => {
            const agentName = p.agentId?.businessName || p.agentId?.name || 'Unknown Agent';
            const planDisplayMap = {
                'monthly': 'Monthly',
                '6_months': '6 Months',
                'yearly': 'Yearly',
                'lifetime': 'Lifetime'
            };

            let statusDisplay = 'Pending';
            if (p.status === 'approved') statusDisplay = 'Success';
            if (p.status === 'rejected') statusDisplay = 'Failed';

            return {
                id: p._id.toString(),
                agentId: p.agentId?._id?.toString() || '',
                agent: agentName,
                email: p.agentId?.email || '-',
                phone: p.agentId?.whatsapp || '-',
                amount: `₹${p.amount.toLocaleString('en-IN')}`,
                rawAmount: p.amount,
                plan: planDisplayMap[p.planType] || p.planType,
                planKey: p.planType,
                status: statusDisplay,
                gateway: p.paymentMethod || 'UPI',
                txnId: p.utrNumber,
                rejectionReason: p.rejectionReason || '',
                date: new Date(p.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
            };
        });

        const totalRevenue = mappedPayments
            .filter(p => p.status === 'Success')
            .reduce((sum, p) => sum + p.rawAmount, 0);

        res.status(200).json({
            success: true,
            data: mappedPayments,
            totalRevenue: `₹${totalRevenue.toLocaleString('en-IN')}`,
            counts: {
                total: mappedPayments.length,
                success: mappedPayments.filter(p => p.status === 'Success').length,
                pending: mappedPayments.filter(p => p.status === 'Pending').length,
                failed: mappedPayments.filter(p => p.status === 'Failed').length
            }
        });
    } catch (err) {
        console.error('[SA GET PAYMENTS ERROR]', err);
        res.status(500).json({ success: false, message: 'Failed to fetch payments' });
    }
};

/**
 * @desc    SuperAdmin: Approve payment and automatically activate plan for the agent
 * @route   PUT /api/sa/payments/:id/approve
 * @access  SuperAdmin
 */
export const saApprovePayment = async (req, res) => {
    try {
        const payment = await PaymentRequest.findById(req.params.id);
        if (!payment) {
            return res.status(404).json({ success: false, message: 'Payment record not found' });
        }

        payment.status = 'approved';
        payment.reviewedAt = new Date();
        payment.rejectionReason = '';
        await payment.save();

        // Upgrade Agent plan
        const agent = await Agent.findById(payment.agentId);
        let planExpiryText = 'forever';
        if (agent) {
            agent.planType = payment.planType;
            agent.totalSpent = (agent.totalSpent || 0) + payment.amount;

            const now = new Date();
            let newExpiry = new Date();
            if (payment.planType === 'monthly') {
                newExpiry.setDate(now.getDate() + 30);
                planExpiryText = `until ${newExpiry.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`;
            } else if (payment.planType === '6_months') {
                newExpiry.setDate(now.getDate() + 180);
                planExpiryText = `until ${newExpiry.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`;
            } else if (payment.planType === 'yearly') {
                newExpiry.setDate(now.getDate() + 365);
                planExpiryText = `until ${newExpiry.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`;
            } else if (payment.planType === 'lifetime') {
                newExpiry.setFullYear(now.getFullYear() + 100);
                planExpiryText = 'for lifetime';
            }

            agent.planExpiry = newExpiry;
            agent.isActive = true;
            await agent.save();
        }

        const planDisplayMap = {
            'monthly': 'Monthly Plan',
            '6_months': '6 Months Plan',
            'yearly': 'Yearly Plan',
            'lifetime': 'Lifetime Access'
        };
        const planTitle = planDisplayMap[payment.planType] || payment.planType;

        // Send in-app notification to Agent Bell Icon
        try {
            const notif = await Notification.create({
                agentId: payment.agentId,
                type: 'payment_approved',
                title: `Payment Approved: ${planTitle} Active!`,
                message: `Your payment of ₹${payment.amount.toLocaleString('en-IN')} (UTR: ${payment.utrNumber}) has been approved! Your ${planTitle} is now active ${planExpiryText}.`
            });

            const io = getIO();
            if (io && payment.agentId) {
                io.to(payment.agentId.toString()).emit('notification', notif);
            }
        } catch (notifErr) {
            console.error('[NOTIF ON PAYMENT APPROVE ERROR]', notifErr);
        }

        res.status(200).json({
            success: true,
            message: `Payment approved! Agent ${agent ? (agent.businessName || agent.name) : ''} has been upgraded to ${payment.planType}.`,
            payment
        });
    } catch (err) {
        console.error('[SA APPROVE PAYMENT ERROR]', err);
        res.status(500).json({ success: false, message: err.message || 'Failed to approve payment' });
    }
};

/**
 * @desc    SuperAdmin: Reject payment proof
 * @route   PUT /api/sa/payments/:id/reject
 * @access  SuperAdmin
 */
export const saRejectPayment = async (req, res) => {
    try {
        const { reason } = req.body;
        const payment = await PaymentRequest.findById(req.params.id);
        if (!payment) {
            return res.status(404).json({ success: false, message: 'Payment record not found' });
        }

        payment.status = 'rejected';
        payment.rejectionReason = reason || 'UTR number could not be verified in bank statement.';
        payment.reviewedAt = new Date();
        await payment.save();

        // Send in-app notification to Agent Bell Icon
        try {
            const notif = await Notification.create({
                agentId: payment.agentId,
                type: 'payment_rejected',
                title: 'Payment Verification Update',
                message: `Your payment proof (UTR: ${payment.utrNumber}) was not approved: ${payment.rejectionReason}. Please visit Pricing to re-submit with the correct reference number.`
            });

            const io = getIO();
            if (io && payment.agentId) {
                io.to(payment.agentId.toString()).emit('notification', notif);
            }
        } catch (notifErr) {
            console.error('[NOTIF ON PAYMENT REJECT ERROR]', notifErr);
        }

        res.status(200).json({
            success: true,
            message: 'Payment rejected. Reason has been logged.',
            payment
        });
    } catch (err) {
        console.error('[SA REJECT PAYMENT ERROR]', err);
        res.status(500).json({ success: false, message: 'Failed to reject payment' });
    }
};
