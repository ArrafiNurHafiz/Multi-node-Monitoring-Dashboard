const crypto = require('crypto');

// Generate a random ID for the node
const generateNodeId = () => {
    return crypto.randomBytes(16).toString('hex');
};

// Simple logger with timestamp
const log = (nodeId, message, type = 'INFO') => {
    const timestamp = new Date().toISOString();
    console.log(`[${timestamp}] [${nodeId.substring(0, 8)}] [${type}] ${message}`);
};

// Verify shared secret (basic security)
const verifyAuth = (req, res, next) => {
    const token = req.headers['x-node-token'];
    const sharedSecret = process.env.SHARED_SECRET || 'default-secret-key';
    
    if (token !== sharedSecret) {
        return res.status(403).json({ error: 'Unauthorized: Invalid Node Token' });
    }
    next();
};

module.exports = { generateNodeId, log, verifyAuth };
