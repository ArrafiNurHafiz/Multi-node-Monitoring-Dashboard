const crypto = require('crypto-js');
const { log } = require('./utils');

class Block {
    constructor(index, timestamp, data, previousHash = '') {
        this.index = index;
        this.timestamp = timestamp;
        this.data = data;
        this.previousHash = previousHash;
        this.hash = this.calculateHash();
        this.nonce = 0;
    }

    calculateHash() {
        return crypto.SHA256(this.index + this.previousHash + this.timestamp + JSON.stringify(this.data) + this.nonce).toString();
    }

    mineBlock(difficulty) {
        while (this.hash.substring(0, difficulty) !== Array(difficulty + 1).join("0")) {
            this.nonce++;
            this.hash = this.calculateHash();
        }
        // console.log("Block mined: " + this.hash);
    }
}

class Blockchain {
    constructor(nodeId) {
        this.chain = [this.createGenesisBlock()];
        this.difficulty = 2; // Keep it low for demo
        this.pendingTransactions = [];
        this.nodeId = nodeId;
    }

    createGenesisBlock() {
        return new Block(0, Date.now(), "Genesis Block", "0");
    }

    getLatestBlock() {
        return this.chain[this.chain.length - 1];
    }

    addBlock(newBlock) {
        newBlock.previousHash = this.getLatestBlock().hash;
        newBlock.mineBlock(this.difficulty);
        this.chain.push(newBlock);
        log(this.nodeId, `Block added: ${newBlock.index}`);
    }

    // Add a block received from another peer (validate first)
    receiveBlock(newBlock) {
        const latestBlock = this.getLatestBlock();
        if (newBlock.index <= latestBlock.index) {
            // We already have this block or a better one
            return false;
        }

        if (newBlock.previousHash !== latestBlock.hash) {
            log(this.nodeId, "Invalid block: Previous hash mismatch", "WARN");
            return false;
        }

        // In a real blockchain, we would validate the hash and PoW here
        this.chain.push(newBlock);
        log(this.nodeId, `Received and added block: ${newBlock.index}`);
        return true;
    }

    createTransaction(transaction) {
        this.pendingTransactions.push(transaction);
    }

    minePendingTransactions() {
        const block = new Block(Date.now(), this.pendingTransactions, this.getLatestBlock().hash);
        block.mineBlock(this.difficulty);

        console.log('Block successfully mined!');
        this.chain.push(block);

        this.pendingTransactions = [];
        return block;
    }

    // Replace chain logic (Longest chain rule)
    replaceChain(newChain) {
        if (newChain.length <= this.chain.length) {
            log(this.nodeId, "Received chain is not longer than current chain.", "INFO");
            return;
        }

        // Validate chain (simplified)
        // ... (Check genesis block, check linking hashes)

        this.chain = newChain;
        log(this.nodeId, "Chain replaced with longer chain from peer.", "INFO");
    }

    isValidChain(chain) {
        if (JSON.stringify(chain[0]) !== JSON.stringify(this.createGenesisBlock())) {
            return false;
        }

        for (let i = 1; i < chain.length; i++) {
            const currentBlock = chain[i];
            const previousBlock = chain[i - 1];

            if (currentBlock.previousHash !== previousBlock.hash) {
                return false;
            }
        }
        return true;
    }
}

module.exports = { Blockchain, Block };
