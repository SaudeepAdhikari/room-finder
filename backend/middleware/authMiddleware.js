const User = require('../models/User');

function requireAdmin(req, res, next) {
    if (!req.session.userId) return res.status(401).json({ error: 'Not authenticated' });
    User.findById(req.session.userId).then(user => {
        if (!user || !user.isAdmin || user.banned) return res.status(403).json({ error: 'Not authorized' });
        next();
    }).catch(err => {
        res.status(500).json({ error: err.message });
    });
}

function invalidateAdminSession(req, res, message) {
    const reject = () => {
        res.clearCookie('admin_sid', { path: '/' });
        res.status(401).json({ error: message });
    };
    if (!req.session || typeof req.session.destroy !== 'function') return reject();
    req.session.destroy(err => {
        if (err) console.error('Failed to invalidate admin session:', err);
        reject();
    });
}

function requireAdminAuth(req, res, next) {
    if (!req.session) {
        return res.status(401).json({ error: 'Admin not authenticated - No session' });
    }
    if (!req.session.adminId) {
        return res.status(401).json({ error: 'Admin not authenticated - Not logged in' });
    }
    User.findById(req.session.adminId).then(admin => {
        if (!admin || !admin.isAdmin || admin.banned) {
            return invalidateAdminSession(req, res, 'Admin account is no longer authorized');
        }
        next();
    }).catch(err => {
        res.status(500).json({ error: err.message });
    });
}

function requireAuth(req, res, next) {
    if (!req.session || !req.session.userId) {
        return res.status(401).json({ error: 'Not authenticated' });
    }
    next();
}

module.exports = {
    requireAuth,
    requireAdmin,
    requireAdminAuth
};
