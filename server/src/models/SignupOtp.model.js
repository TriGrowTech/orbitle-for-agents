import mongoose from 'mongoose';

const signupOtpSchema = new mongoose.Schema({
    email: {
        type: String,
        required: true,
        lowercase: true,
        trim: true,
        index: true
    },
    hashedOtp: {
        type: String,
        required: true
    },
    name: {
        type: String,
        default: ''
    },
    verified: {
        type: Boolean,
        default: false
    },
    createdAt: {
        type: Date,
        default: Date.now,
        expires: 600 // 10 minutes TTL: MongoDB automatically purges expired documents
    }
});

export default mongoose.model('SignupOtp', signupOtpSchema);
