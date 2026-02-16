const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const { generateNodeId, log, verifyAuth } = require('./utils');
const P2P = require('./p2p');
const { Blockchain } = require('./blockchain');

const app = express();
app.use(bodyParser.json({ limit: '50mb' })); // Increase limit for large files
app.use(cors({ origin: '*' })); // Allow all origins for dashboard

// Node Configuration
const PORT = process.env.PORT || 3000;
const NODE_ID = process.env.NODE_ID || generateNodeId();
const SHARED_SECRET = process.env.SHARED_SECRET || 'default-secret-key';

// State
let isActive = true;
const receivedMessages = []; // Store last 20 messages for UI visualization

// Initialize Components
const p2p = new P2P(NODE_ID, PORT);
const blockchain = new Blockchain(NODE_ID);

// Middleware to check active state
const checkActive = (req, res, next) => {
    if (!isActive && req.path !== '/toggle' && req.path !== '/health') {
        return res.status(503).json({ error: 'Node is deactivated' });
    }
    next();
};

app.use(checkActive);

// ---------------------------------------------------------
// API Endpoints
// ---------------------------------------------------------

// Health Check
app.get('/health', (req, res) => {
    res.json({
        status: isActive ? 'UP' : 'STOPPED',
        nodeId: NODE_ID,
        peers: p2p.getPeers().length,
        blocks: blockchain.chain.length
    });
});

// Toggle Node State
app.post('/toggle', verifyAuth, (req, res) => {
    isActive = !isActive;
    log(NODE_ID, `Node state changed to: ${isActive ? 'ACTIVE' : 'INACTIVE'}`);
    res.json({ message: `Node is now ${isActive ? 'Active' : 'Inactive'}`, isActive });
});

// Get Recent Messages (for UI visualization)
app.get('/messages', (req, res) => {
    res.json(receivedMessages);
});

// Get Peers
app.get('/peers', (req, res) => {
    res.json({ nodeId: NODE_ID, peers: p2p.getPeers() });
});

// Connect to a new peer
app.post('/connect', verifyAuth, (req, res) => {
    const { peerUrl } = req.body;
    if (p2p.addPeer(peerUrl)) {
        // Handshake: Send our details to them
        const myUrl = process.env.EXTERNAL_URL || `http://localhost:${PORT}`;
        p2p.send(peerUrl, 'HANDSHAKE', { url: myUrl });
        res.json({ message: `Connected to ${peerUrl}` });
    } else {
        res.status(400).json({ message: 'Peer already exists or invalid' });
    }
});

// Broadcast a message
app.post('/broadcast', verifyAuth, (req, res) => {
    const { type, payload } = req.body;
    p2p.broadcast(type, payload);
    res.json({ message: 'Broadcast sent' });
});

// Incoming Message Handler
app.post('/message', verifyAuth, (req, res) => {
    const { type, payload, sender } = req.body;

    // Store in history for visualization
    const timestamp = new Date().toLocaleTimeString();

    if (type === 'CHAT') {
        receivedMessages.unshift({ time: timestamp, from: sender, type: 'CHAT', content: payload });
    } else if (type === 'FILE') {
        const name = payload.filename || 'unknown';
        receivedMessages.unshift({ time: timestamp, from: sender, type: 'FILE', content: `File: ${name}` });
    }
    if (receivedMessages.length > 20) receivedMessages.pop();

    p2p.handleMessage(req.body);
    res.json({ status: 'received' });
});

// Blockchain Endpoints
app.get('/chain', (req, res) => {
    res.json(blockchain.chain);
});

app.post('/mine', verifyAuth, (req, res) => {
    const { data } = req.body;
    blockchain.createTransaction(data);
    const minedBlock = blockchain.minePendingTransactions();

    p2p.broadcast('NEW_BLOCK', minedBlock);
    res.json({ message: 'Block mined and broadcasted', block: minedBlock });
});

// AI Worker Task Endpoint
app.post('/task', verifyAuth, (req, res) => {
    const { task } = req.body;
    log(NODE_ID, `Received AI task: ${task}`);

    // Simulate processing
    setTimeout(() => {
        log(NODE_ID, `Completed task: ${task}`);
        p2p.broadcast('TASK_COMPLETE', { task, result: 'Processed Result' });
    }, 2000);

    res.json({ message: 'Task received and processing started' });
});

// ---------------------------------------------------------
// P2P Message Handling Logic
// ---------------------------------------------------------

p2p.onMessage((type, payload, sender) => {
    switch (type) {
        case 'HANDSHAKE':
            log(NODE_ID, `Handshake received from ${sender}`);
            p2p.addPeer(sender);
            break;

        case 'NEW_BLOCK':
            log(NODE_ID, `New block received from ${sender}`);
            // Simplified validation
            break;

        case 'CHAIN_SYNC':
            break;

        case 'TASK_COMPLETE':
            log(NODE_ID, `Peer completed task: ${payload.task}`);
            break;

        case 'FILE':
            const fileInfo = payload.filename ? payload.filename : 'Unknown File';
            const sizeInfo = payload.size ? payload.size : 'Unknown Size';
            log(NODE_ID, `Received FILE from ${sender}: ${fileInfo} (${sizeInfo} bytes)`);
            break;

        case 'CHAT':
            log(NODE_ID, `Received CHAT from ${sender}: ${payload}`);
            break;

        default:
            log(NODE_ID, `Unknown message type: ${type}`);
    }
});

app.listen(PORT, async () => {
    log(NODE_ID, `Node running on port ${PORT}`);

    if (process.env.SEED_PEERS) {
        const seeds = process.env.SEED_PEERS.split(',');
        seeds.forEach(seed => {
            if (seed !== `http://localhost:${PORT}`) {
                p2p.addPeer(seed);
            }
        });
    }
});
