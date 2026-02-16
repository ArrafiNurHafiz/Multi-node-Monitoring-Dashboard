#!/bin/bash

# Kill any running nodes first (optional functionality can be added, strict kill for now)
killall node 2>/dev/null

echo "Starting Node 1 on port 3000..."
PORT=3000 NODE_ID=node1 SHARED_SECRET=my-secret-token EXTERNAL_URL=http://localhost:3000 SEED_PEERS=http://localhost:3001,http://localhost:3002 node src/index.js &
PID1=$!

echo "Starting Node 2 on port 3001..."
PORT=3001 NODE_ID=node2 SHARED_SECRET=my-secret-token EXTERNAL_URL=http://localhost:3001 SEED_PEERS=http://localhost:3000,http://localhost:3002 node src/index.js &
PID2=$!

echo "Starting Node 3 on port 3002..."
PORT=3002 NODE_ID=node3 SHARED_SECRET=my-secret-token EXTERNAL_URL=http://localhost:3002 SEED_PEERS=http://localhost:3000,http://localhost:3001 node src/index.js &
PID3=$!

echo "Nodes started with PIDs: $PID1, $PID2, $PID3"
echo "Open dashboard/index.html in your browser to monitor."
echo "Press Ctrl+C to stop all nodes."

trap "kill $PID1 $PID2 $PID3; exit" INT
wait
