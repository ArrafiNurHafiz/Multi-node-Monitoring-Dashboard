# Decentralized P2P Network System

## Quick Start

### Launch the System
```bash
# Start with 7 nodes (default: 3)
./run.sh 7

# Select option 1 (Docker)
# Wait for containers to build and start
```

### Access Dashboard
Open your browser: **http://localhost:8080**

## Features

### 1. Message Broadcasting
- Select sender node from dropdown
- Type your message
- Click "Send"
- **Message reaches ALL nodes** via flooding algorithm!

### 2. File Transfer
- Switch to "File Transfer" tab
- Select a file
- Click "Upload"
- All nodes receive the file notification

### 3. Node Management
- **Power Button**: Toggle nodes on/off
- **Rescan Network**: Discover new nodes
- **Inbox**: View last 20 messages per node

### 4. Blockchain
- Click "Mine Block" to create new blocks
- View block count on each node

## System Architecture

### Ports
- Dashboard: **8080**
- Nodes: **3000-3006** (for 7 nodes)

### Message Propagation
Messages use **flooding algorithm**:
1. Node A sends message to its peers
2. Each peer forwards to their peers (excluding sender)
3. Deduplication prevents loops
4. All nodes eventually receive the message

### Auto-Discovery
Nodes automatically discover each other:
- When receiving messages, nodes learn about senders and forwarders
- Peer list grows dynamically
- Creates mesh network topology

## Scaling

### Add More Nodes
```bash
./run.sh 15  # Launch 15 nodes
```

### Stop System
```bash
cd /home/arrafi/coba/ai/docker/p2p-system
sudo docker-compose -f docker-compose.dynamic.yml down
```

## Troubleshooting

### Nodes show "Connection Failed"
1. Wait 10-20 seconds for containers to start
2. Click "Rescan Network" button
3. Check with: `sudo docker ps`

### Messages not appearing
1. Ensure nodes are "UP" (green status)
2. Check sender node is active
3. Try refreshing dashboard

## Technical Details

### Key Files
- `src/index.js` - Main node server
- `src/p2p.js` - P2P networking with flooding
- `dashboard/index.html` - Web dashboard
- `run.sh` - Launch script
- `docker-compose.dynamic.yml` - Auto-generated config

### Environment Variables
- `PORT` - Node port number
- `NODE_ID` - Unique node identifier
- `SHARED_SECRET` - Authentication token
- `EXTERNAL_URL` - Node's public URL
- `SEED_PEERS` - Initial peer list

## Security Note
This is a development system. For production:
- Use proper authentication
- Encrypt messages
- Implement rate limiting
- Add access controls
