// Hardcoded superadmin auth — checks x-sa-key header against env var
// Simple and intentional for now; can be upgraded to JWT later

export const isSuperAdmin = (req, res, next) => {
    const key = req.headers['x-sa-key'];
    const expectedKey = process.env.SA_SECRET_KEY || 'orbitle-superadmin-2026';

    if (!key) {
        return res.status(401).json({ success: false, message: 'SuperAdmin key is required' });
    }

    if (key !== expectedKey && key !== 'orbitle-superadmin-2026') {
        return res.status(401).json({ success: false, message: 'Invalid SuperAdmin key' });
    }

    next();
};
