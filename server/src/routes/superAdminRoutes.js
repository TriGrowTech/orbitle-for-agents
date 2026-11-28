import express from 'express';
import { isSuperAdmin } from '../middleware/superAdminAuth.js';
import {
    sendNotification,
    getNotificationHistory
} from '../controllers/notificationController.js';
import {
    getAllTickets,
    saGetTicketDetail,
    replyToTicket,
    resolveTicket,
    getAllCalls,
    updateCallStatus,
    enrichAgentBusinessNames
} from '../controllers/supportController.js';
import {
    saGetKycList,
    saApproveKyc,
    saRejectKyc
} from '../controllers/kycController.js';
import {
    saGetPayments,
    saApprovePayment,
    saRejectPayment
} from '../controllers/paymentController.js';
import Agent from '../models/Agent.model.js';
import SupportTicket from '../models/SupportTicket.model.js';
import CallRequest from '../models/CallRequest.model.js';
import Notification from '../models/Notification.model.js';
import { getIO } from '../utils/socket.js';

const router = express.Router();

// All routes require superadmin auth
router.use(isSuperAdmin);

// ── Dashboard Overview Stats ──────────────────────────────────────────────
router.get('/dashboard/stats', async (req, res) => {
    try {
        const now = new Date();
        const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
        const in48Hours = new Date(now.getTime() + 48 * 60 * 60 * 1000);

        const allAgents = await Agent.find().sort({ createdAt: -1 });
        const openTickets = await SupportTicket.find({ status: { $in: ['open', 'in_progress'] } })
            .populate('agentId', 'name businessName')
            .sort({ createdAt: -1 });
        const pendingCalls = await CallRequest.find({ status: 'pending' })
            .populate('agentId', 'name businessName')
            .sort({ preferredDate: 1 });

        let totalAgents = allAgents.length;
        let activeTrials = 0;
        let paidAgents = 0;
        let expiredToday = 0;
        let totalRevenueAmount = 0;

        const PLAN_PRICES = {
            'monthly': 499,
            '6_months': 2499,
            'yearly': 3999,
            'lifetime': 14999
        };

        const todaysActions = [];
        const recentPayments = [];

        allAgents.forEach(agent => {
            const isTrial = agent.planType === 'trial' || !agent.planType;
            const trialEnd = agent.trialEndsAt ? new Date(agent.trialEndsAt) : null;
            const planEnd = agent.planExpiry ? new Date(agent.planExpiry) : null;

            if (agent.isActive && isTrial) {
                if (trialEnd && trialEnd >= now) {
                    activeTrials++;
                    if (trialEnd <= in48Hours) {
                        const isToday = trialEnd <= endOfToday;
                        if (isToday) expiredToday++;
                        todaysActions.push({
                            id: `trial_${agent._id}`,
                            type: 'trial_expiring',
                            agent: agent.businessName || agent.name,
                            action: isToday ? 'Trial expires today' : 'Trial expires in 24-48 hours',
                            priority: 'high',
                            time: isToday ? 'Today' : 'Tomorrow',
                            targetTab: 'agents'
                        });
                    }
                }
            } else if (agent.isActive && ['monthly', '6_months', 'yearly'].includes(agent.planType)) {
                if (!planEnd || planEnd >= now) {
                    paidAgents++;
                    const price = PLAN_PRICES[agent.planType] || 2499;
                    totalRevenueAmount += price;
                    recentPayments.push({
                        agent: agent.businessName || agent.name,
                        amount: `₹${price.toLocaleString('en-IN')}`,
                        plan: agent.planType === '6_months' ? '6 Months' : 'Yearly',
                        date: new Date(agent.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
                    });
                }
            } else if (agent.isActive && agent.planType === 'lifetime') {
                paidAgents++;
                const price = PLAN_PRICES['lifetime'];
                totalRevenueAmount += price;
                recentPayments.push({
                    agent: agent.businessName || agent.name,
                    amount: `₹${price.toLocaleString('en-IN')}`,
                    plan: 'Lifetime',
                    date: new Date(agent.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
                });
            }
        });

        // Add open support tickets to actions
        openTickets.slice(0, 3).forEach(ticket => {
            todaysActions.push({
                id: `ticket_${ticket._id}`,
                type: 'support_open',
                agent: ticket.agentId?.businessName || ticket.agentId?.name || 'Agent',
                action: `Support ticket: "${ticket.subject}"`,
                priority: 'medium',
                time: 'Needs reply',
                targetTab: 'support'
            });
        });

        // Add pending calls to actions
        pendingCalls.slice(0, 2).forEach(call => {
            todaysActions.push({
                id: `call_${call._id}`,
                type: 'call_scheduled',
                agent: call.agentId?.businessName || call.agentId?.name || 'Agent',
                action: `Scheduled Call (${call.timeSlot || 'Pending'})`,
                priority: 'low',
                time: call.preferredDate || 'Upcoming',
                targetTab: 'support'
            });
        });

        const recentSignups = allAgents.slice(0, 4).map(agent => ({
            name: agent.businessName || agent.name,
            email: agent.email,
            date: new Date(agent.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
        }));

        const recentTicketsList = openTickets.slice(0, 4).map(ticket => ({
            agent: ticket.agentId?.businessName || ticket.agentId?.name || 'Agent',
            subject: ticket.subject,
            status: ticket.status === 'open' ? 'Open' : (ticket.status === 'in_progress' ? 'In Progress' : 'Resolved')
        }));

        let formattedRevenue = '₹0';
        if (totalRevenueAmount >= 100000) {
            formattedRevenue = `₹${(totalRevenueAmount / 100000).toFixed(1)}L`;
        } else if (totalRevenueAmount > 0) {
            formattedRevenue = `₹${totalRevenueAmount.toLocaleString('en-IN')}`;
        }

        const stats = [
            { label: 'Total Agents', value: totalAgents.toString() },
            { label: 'Active Trials', value: activeTrials.toString() },
            { label: 'Paid Agents', value: paidAgents.toString() },
            { label: 'Expired Today', value: expiredToday.toString() },
            { label: 'Total Revenue', value: formattedRevenue },
            { label: 'Open Support Tickets', value: openTickets.length.toString() },
        ];

        return res.status(200).json({
            success: true,
            data: {
                stats,
                todaysActions,
                recentSignups,
                recentTickets: recentTicketsList,
                recentPayments: recentPayments.slice(0, 4)
            }
        });
    } catch (err) {
        console.error('[SA DASHBOARD STATS ERROR]', err);
        return res.status(500).json({ success: false, message: 'Server Error' });
    }
});

// ── Calendar Events (Calls & Support Schedule) ───────────────────────────
router.get('/calendar/events', async (req, res) => {
    try {
        const calls = await CallRequest.find()
            .populate('agentId', 'name businessName phone whatsapp')
            .sort({ createdAt: -1 });

        const tickets = await SupportTicket.find()
            .populate('agentId', 'name businessName')
            .sort({ createdAt: -1 });

        await enrichAgentBusinessNames(calls);
        await enrichAgentBusinessNames(tickets);

        const events = [];

        // Map call requests to calendar events
        calls.forEach((call, index) => {
            let eventDate = call.preferredDate ? new Date(call.preferredDate) : new Date(call.createdAt);
            if (isNaN(eventDate.getTime())) {
                eventDate = new Date(call.createdAt);
            }

            events.push({
                id: `call_${call._id}`,
                type: 'call',
                title: `Call: ${call.timeSlot || 'Scheduled Call'}`,
                agent: call.agentId?.businessName || call.agentId?.name || 'Agent',
                time: call.timeSlot || '10:00 AM',
                status: call.status === 'completed' ? 'completed' : 'pending',
                date: eventDate,
                description: `Phone: ${call.phone || call.agentId?.whatsapp || 'N/A'}`
            });
        });

        // Map support tickets to calendar events
        tickets.forEach((ticket, index) => {
            events.push({
                id: `ticket_${ticket._id}`,
                type: 'resolution',
                title: `Ticket: ${ticket.subject}`,
                agent: ticket.agentId?.businessName || ticket.agentId?.name || 'Agent',
                time: new Date(ticket.createdAt).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
                status: ticket.status === 'resolved' ? 'completed' : 'pending',
                date: new Date(ticket.createdAt),
                description: `Status: ${ticket.status}`
            });
        });

        return res.status(200).json({ success: true, data: events });
    } catch (err) {
        console.error('[SA CALENDAR EVENTS ERROR]', err);
        return res.status(500).json({ success: false, message: 'Server Error' });
    }
});

// ── KYC Document Verification ────────────────────────────────────────────────
router.get('/kyc', saGetKycList);
router.put('/kyc/:agentId/approve', saApproveKyc);
router.put('/kyc/:agentId/reject', saRejectKyc);

// ── Payments & Transactions ─────────────────────────────────────────────────
router.get('/payments', saGetPayments);
router.put('/payments/:id/approve', saApprovePayment);
router.put('/payments/:id/reject', saRejectPayment);

// ── Notifications ─────────────────────────────────────────────────────────────
router.post('/notifications', sendNotification);
router.get('/notifications', getNotificationHistory);

// ── Support Tickets ───────────────────────────────────────────────────────────
router.get('/support', getAllTickets);
router.get('/support/calls', getAllCalls);           // must be before :id
router.get('/support/:id', saGetTicketDetail);
router.post('/support/:id/reply', replyToTicket);
router.put('/support/:id/resolve', resolveTicket);
router.put('/support/calls/:id', updateCallStatus);

// ── Agents list (for notification targeting dropdown) ─────────────────────────
router.get('/agents/list', async (req, res) => {
    try {
        const agents = await Agent.find({ isActive: true })
            .select('name email subdomain businessName')
            .sort({ name: 1 });

        return res.status(200).json({ success: true, data: agents });
    } catch (err) {
        console.error('[SA AGENTS LIST ERROR]', err);
        return res.status(500).json({ success: false, message: 'Server Error' });
    }
});

// ── GET /api/sa/agents — Get all agents with calculated subscription statuses ──
router.get('/agents', async (req, res) => {
    try {
        const agents = await Agent.find().sort({ createdAt: -1 });
        const now = new Date();
        const formattedAgents = agents.map(agent => {
            let status = 'Trial';
            let trialEnd = '-';
            
            if (!agent.isActive) {
                status = 'Expired';
            } else if (agent.planType === 'trial') {
                if (agent.trialEndsAt && new Date(agent.trialEndsAt) < now) {
                    status = 'Expired';
                } else {
                    status = 'Trial';
                }
                trialEnd = agent.trialEndsAt ? new Date(agent.trialEndsAt).toLocaleDateString('en-US', {
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric'
                }) : '-';
            } else if (['6_months', 'yearly'].includes(agent.planType)) {
                if (agent.planExpiry && new Date(agent.planExpiry) < now) {
                    status = 'Expired';
                } else {
                    status = 'Paid';
                }
            } else if (agent.planType === 'lifetime') {
                status = 'Paid';
            }

            return {
                id: agent._id,
                name: agent.name,
                email: agent.email,
                subdomain: agent.subdomain,
                status,
                trialEnd,
                joined: new Date(agent.createdAt).toLocaleDateString('en-US', {
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric'
                })
            };
        });

        return res.status(200).json({ success: true, data: formattedAgents });
    } catch (err) {
        console.error('[SA GET AGENTS ERROR]', err);
        return res.status(500).json({ success: false, message: 'Server Error' });
    }
});

// ── GET /api/sa/agents/:id — Get details of a single agent ───────────────────
router.get('/agents/:id', async (req, res) => {
    try {
        const agent = await Agent.findById(req.params.id);
        if (!agent) {
            return res.status(404).json({ success: false, message: 'Agent not found' });
        }

        const now = new Date();
        let status = 'Trial';
        let trialEnd = '-';
        
        if (!agent.isActive) {
            status = 'Expired';
        } else if (agent.planType === 'trial') {
            if (agent.trialEndsAt && new Date(agent.trialEndsAt) < now) {
                status = 'Expired';
            } else {
                status = 'Trial';
            }
            trialEnd = agent.trialEndsAt ? new Date(agent.trialEndsAt).toLocaleDateString('en-US', {
                year: 'numeric',
                month: 'short',
                day: 'numeric'
            }) : '-';
        } else if (['6_months', 'yearly'].includes(agent.planType)) {
            if (agent.planExpiry && new Date(agent.planExpiry) < now) {
                status = 'Expired';
            } else {
                status = 'Paid';
            }
        } else if (agent.planType === 'lifetime') {
            status = 'Paid';
        }

        const formatted = {
            id: agent._id,
            name: agent.name,
            email: agent.email,
            phone: agent.whatsapp || '-',
            agency: agent.businessName || '-',
            subdomain: `${agent.subdomain}.orbitle.com`,
            joined: new Date(agent.createdAt).toLocaleDateString('en-US', {
                year: 'numeric',
                month: 'short',
                day: 'numeric'
            }),
            status,
            trialEnd,
            planType: agent.planType,
            planExpiry: agent.planExpiry ? new Date(agent.planExpiry).toLocaleDateString('en-US', {
                year: 'numeric',
                month: 'short',
                day: 'numeric'
            }) : '-'
        };

        return res.status(200).json({ success: true, data: formatted });
    } catch (err) {
        console.error('[SA GET AGENT DETAIL ERROR]', err);
        return res.status(500).json({ success: false, message: 'Server Error' });
    }
});

// ── PUT /api/sa/agents/:id/extend-trial — Extend trial by days ───────────────
router.put('/agents/:id/extend-trial', async (req, res) => {
    try {
        const { days } = req.body;
        if (!days || isNaN(days)) {
            return res.status(400).json({ success: false, message: 'Valid days parameter is required' });
        }

        const agent = await Agent.findById(req.params.id);
        if (!agent) {
            return res.status(404).json({ success: false, message: 'Agent not found' });
        }

        const currentTrialEnd = agent.trialEndsAt ? new Date(agent.trialEndsAt) : new Date();
        const baseDate = currentTrialEnd < new Date() ? new Date() : currentTrialEnd;
        baseDate.setDate(baseDate.getDate() + parseInt(days));
        
        agent.trialEndsAt = baseDate;
        agent.planType = 'trial';
        agent.isActive = true;
        await agent.save();

        // Real-time Socket.io broadcast to agent
        const io = getIO();
        if (io) {
            io.to(agent._id.toString()).emit('agent_status_changed', { trialEndsAt: agent.trialEndsAt, planType: 'trial', isActive: true });
            io.emit('agent_status_changed', { agentId: agent._id.toString(), trialEndsAt: agent.trialEndsAt, planType: 'trial', isActive: true });
        }

        // Send in-app notification to Agent Bell icon
        try {
            const notif = await Notification.create({
                agentId: agent._id,
                type: 'offer',
                title: `Trial Extended by ${days} Days!`,
                message: `SuperAdmin has extended your free trial by ${days} days. Your new trial end date is ${baseDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}.`
            });

            if (io) {
                io.to(agent._id.toString()).emit('notification', notif);
            }
        } catch (notifErr) {
            console.error('[NOTIF ON EXTEND TRIAL ERROR]', notifErr);
        }

        return res.status(200).json({ success: true, message: `Trial extended by ${days} days to ${baseDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`, trialEndsAt: baseDate });
    } catch (err) {
        console.error('[SA EXTEND TRIAL ERROR]', err);
        return res.status(500).json({ success: false, message: 'Server Error' });
    }
});

// ── PUT /api/sa/agents/:id/activate-plan — Activate custom subscription plan ──
router.put('/agents/:id/activate-plan', async (req, res) => {
    try {
        const { plan } = req.body;
        if (!plan) {
            return res.status(400).json({ success: false, message: 'Plan type is required' });
        }

        const agent = await Agent.findById(req.params.id);
        if (!agent) {
            return res.status(404).json({ success: false, message: 'Agent not found' });
        }

        let planExpiry = null;
        const now = new Date();
        if (plan === 'monthly') {
            planExpiry = new Date(now.setMonth(now.getMonth() + 1));
        } else if (plan === '6_months') {
            planExpiry = new Date(now.setMonth(now.getMonth() + 6));
        } else if (plan === 'yearly') {
            planExpiry = new Date(now.setFullYear(now.getFullYear() + 1));
        } else if (plan === 'lifetime') {
            planExpiry = null;
        }

        agent.planType = plan;
        agent.planExpiry = planExpiry;
        agent.isActive = true;
        await agent.save();

        // Send in-app notification to Agent Bell Icon
        try {
            const planDisplayMap = {
                'monthly': 'Monthly Plan',
                '6_months': '6 Months Plan',
                'yearly': 'Yearly Plan',
                'lifetime': 'Lifetime Access'
            };
            const planTitle = planDisplayMap[plan] || plan;
            const expiryText = planExpiry ? `active until ${planExpiry.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}` : 'active with lifetime access';

            const notif = await Notification.create({
                agentId: agent._id,
                type: 'payment_approved',
                title: `Plan Activated: ${planTitle}`,
                message: `SuperAdmin has activated your ${planTitle}! Your plan is now ${expiryText}. All features and tools are unlocked.`
            });

            const io = getIO();
            if (io) {
                io.to(agent._id.toString()).emit('notification', notif);
                io.to(agent._id.toString()).emit('agent_status_changed', { planType: plan, planExpiry, isActive: true });
                io.emit('agent_status_changed', { agentId: agent._id.toString(), planType: plan, planExpiry, isActive: true });
            }
        } catch (notifErr) {
            console.error('[NOTIF ON ACTIVATE PLAN ERROR]', notifErr);
        }

        return res.status(200).json({ success: true, message: `Plan ${plan} activated successfully` });
    } catch (err) {
        console.error('[SA ACTIVATE PLAN ERROR]', err);
        return res.status(500).json({ success: false, message: 'Server Error' });
    }
});

// ── PUT /api/sa/agents/:id/deactivate — Toggle agent active status ───────────
router.put('/agents/:id/deactivate', async (req, res) => {
    try {
        const agent = await Agent.findById(req.params.id);
        if (!agent) {
            return res.status(404).json({ success: false, message: 'Agent not found' });
        }

        agent.isActive = !agent.isActive;
        await agent.save();

        // Emit Socket.io event for real-time instant synchronization
        const io = getIO();
        if (io) {
            io.to(agent._id.toString()).emit('agent_status_changed', { isActive: agent.isActive });
            io.emit('agent_status_changed', { agentId: agent._id.toString(), isActive: agent.isActive });
        }

        return res.status(200).json({ success: true, message: `Agent status updated successfully`, isActive: agent.isActive });
    } catch (err) {
        console.error('[SA DEACTIVATE AGENT ERROR]', err);
        return res.status(500).json({ success: false, message: 'Server Error' });
    }
});

// ── DELETE /api/sa/agents/:id — Delete agent permanently ──────────────────────
router.delete('/agents/:id', async (req, res) => {
    try {
        const agent = await Agent.findByIdAndDelete(req.params.id);
        if (!agent) {
            return res.status(404).json({ success: false, message: 'Agent not found' });
        }

        return res.status(200).json({ success: true, message: 'Agent deleted successfully' });
    } catch (err) {
        console.error('[SA DELETE AGENT ERROR]', err);
        return res.status(500).json({ success: false, message: 'Server Error' });
    }
});

export default router;
