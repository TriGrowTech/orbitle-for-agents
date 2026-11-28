import mongoose from 'mongoose';

const paymentRequestSchema = new mongoose.Schema({
    agentId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Agent',
        required: true
    },
    planType: {
        type: String,
        enum: ['monthly', '6_months', 'yearly', 'lifetime'],
        required: true
    },
    amount: {
        type: Number,
        required: true
    },
    paymentMethod: {
        type: String,
        default: 'UPI'
    },
    utrNumber: {
        type: String,
        required: [true, 'UTR / Reference Number is required'],
        trim: true
    },
    status: {
        type: String,
        enum: ['pending', 'approved', 'rejected'],
        default: 'pending'
    },
    rejectionReason: {
        type: String,
        default: ''
    },
    createdAt: {
        type: Date,
        default: Date.now
    },
    reviewedAt: {
        type: Date
    }
});

export default mongoose.model('PaymentRequest', paymentRequestSchema);
