const axios = require('axios');
const { log } = require('./utils');

class P2P {
    constructor(nodeId, port) {
        this.nodeId = nodeId;
        this.port = port;
        this.peers = new Set(); // Stores peer URLs like "http://localhost:3001"
        this.messageHandlers = [];
        this.seenMessages = new Map(); // Track message IDs to prevent loops
    }

    // Add a new peer
    addPeer(peerUrl) {
        if (!peerUrl || peerUrl === `http://localhost:${this.port}` || peerUrl === `http://127.0.0.1:${this.port}`) {
            return false;
        }
        if (!this.peers.has(peerUrl)) {
            this.peers.add(peerUrl);
            log(this.nodeId, `Peer added: ${peerUrl}`);
            return true;
        }
        return false;
    }

    // Remove a dead peer
    removePeer(peerUrl) {
        if (this.peers.has(peerUrl)) {
            this.peers.delete(peerUrl);
            log(this.nodeId, `Peer removed: ${peerUrl}`, "WARN");
        }
    }

    // Get list of peers
    getPeers() {
        return Array.from(this.peers);
    }

    // Send a message to a specific peer
    async send(peerUrl, type, payload, messageId, originalSender) {
        try {
            const senderUrl = process.env.EXTERNAL_URL || `http://localhost:${this.port}`;
            await axios.post(`${peerUrl}/message`, {
                type,
                payload,
                sender: originalSender || senderUrl, // Preserve original sender
                messageId: messageId || this.generateMessageId(),
                forwarder: senderUrl // Who is forwarding this
            }, {
                headers: { 'x-node-token': process.env.SHARED_SECRET || 'default-secret-key' },
                timeout: 2000
            });
        } catch (error) {
            log(this.nodeId, `Failed to send to ${peerUrl}: ${error.message}`, "ERROR");
            this.removePeer(peerUrl);
        }
    }

    // Generate unique message ID
    generateMessageId() {
        return `${this.nodeId}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    }

    // Broadcast a message to all known peers
    broadcast(type, payload) {
        const messageId = this.generateMessageId();
        this.seenMessages.set(messageId, Date.now());
        this.peers.forEach(peerUrl => {
            this.send(peerUrl, type, payload, messageId);
        });
    }

    // Register a handler for incoming messages
    onMessage(handler) {
        this.messageHandlers.push(handler);
    }

    // Process an incoming message
    handleMessage(data) {
        const { type, payload, sender, messageId, forwarder } = data;

        // Deduplication: Skip if we've seen this message
        if (messageId && this.seenMessages.has(messageId)) {
            return; // Already processed
        }

        // Mark as seen
        if (messageId) {
            this.seenMessages.set(messageId, Date.now());
            // Clean up old messages (keep last 1000)
            if (this.seenMessages.size > 1000) {
                const oldestKey = this.seenMessages.keys().next().value;
                this.seenMessages.delete(oldestKey);
            }
        }

        log(this.nodeId, `Received ${type} from ${sender}${forwarder ? ` (via ${forwarder})` : ''}`);

        // Auto-add sender and forwarder as known peers
        if (sender && sender !== `http://localhost:${this.port}`) {
            this.addPeer(sender);
        }
        if (forwarder && forwarder !== `http://localhost:${this.port}` && forwarder !== sender) {
            this.addPeer(forwarder);
        }

        // Execute local handlers
        this.messageHandlers.forEach(handler => handler(type, payload, sender));

        // FLOODING: Re-broadcast to other peers (except sender and forwarder)
        this.peers.forEach(peerUrl => {
            if (peerUrl !== sender && peerUrl !== forwarder) {
                this.send(peerUrl, type, payload, messageId, sender);
            }
        });
    }
}

module.exports = P2P;
