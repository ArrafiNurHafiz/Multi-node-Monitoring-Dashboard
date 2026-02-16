#!/bin/bash

# Default node count
NODE_COUNT=${1:-3}

# Function to generate dynamic docker-compose file
generate_compose() {
    COUNT=$1
    echo "Generating configuration for $COUNT nodes..."
    
    # Start of docker-compose content
    cat > docker-compose.dynamic.yml <<EOL
version: '3.8'

services:
  dashboard:
    image: nginx:alpine
    container_name: p2p-dashboard
    volumes:
      - ./dashboard:/usr/share/nginx/html
    ports:
      - "8080:80"
    networks:
      - p2p-network

EOL

    # Loop to generate nodes
    for (( i=1; i<=COUNT; i++ ))
    do
      PORT=$((3000 + i - 1))
      
      # Build seed peer list (connect to previous node, and node 1)
      SEEDS=""
      if [ $i -gt 1 ]; then
         SEEDS="http://node1:3000"
         PREV=$((i - 1))
         PREV_PORT=$((3000 + PREV - 1))
         SEEDS="$SEEDS,http://node$PREV:$PREV_PORT"
      fi

      cat >> docker-compose.dynamic.yml <<EOL
  node$i:
    build: .
    container_name: p2p-node-$i
    volumes:
      - ./src:/app/src
    environment:
      - PORT=$PORT
      - NODE_ID=node$i
      - SHARED_SECRET=my-secret-token
      - EXTERNAL_URL=http://node$i:$PORT
      - SEED_PEERS=$SEEDS
    ports:
      - "$PORT:$PORT"
    networks:
      - p2p-network

EOL
    done

    # Network definition
    cat >> docker-compose.dynamic.yml <<EOL
networks:
  p2p-network:
    driver: bridge
EOL
}

# Function to run with Docker
run_docker() {
    echo "Using Docker Compose..."
    generate_compose $NODE_COUNT
    
    # Cleanup ports first (optional but good)
    echo "Cleaning up any usage on ports..."
    sudo fuser -k 8080/tcp 2>/dev/null
    for (( i=1; i<=NODE_COUNT; i++ )); do
        PORT=$((3000 + i - 1))
        sudo fuser -k $PORT/tcp 2>/dev/null
    done
    
    echo "Starting $NODE_COUNT nodes..."
    # Always use sudo as requested/implied by previous context
    if sudo docker-compose -f docker-compose.dynamic.yml up -d --build; then
        echo "Nodes started successfully."
        echo "Dashboard is running at http://localhost:8080"
        echo "Nodes are running on ports 3000-$((3000 + NODE_COUNT - 1))"
    else
        echo "Failed to start Docker. Check permissions or Docker status."
        exit 1
    fi
}

# Function to run locally (Legacy/Dev)
run_local() {
    echo "Running locally..."
    if ! command -v npm &> /dev/null; then
         echo "Error: 'npm' is not found. Please install Node.js."
         exit 1
    fi
    npm install
    
    # Kill ports
    PORT=$((3000))
    for (( i=1; i<=NODE_COUNT; i++ )); do
        fuser -k $PORT/tcp 2>/dev/null
        PORT=$((PORT + 1))
    done

    echo "Starting $NODE_COUNT nodes locally..."
    
    for (( i=1; i<=NODE_COUNT; i++ )); do
        PORT=$((3000 + i - 1))
        SEEDS=""
        if [ $i -gt 1 ]; then
             SEEDS="http://localhost:3000"
        fi
        
        echo "Starting Node $i (Port $PORT)..."
        PORT=$PORT NODE_ID=node$i SHARED_SECRET=my-secret-token EXTERNAL_URL=http://localhost:$PORT SEED_PEERS=$SEEDS npm start > node$i.log 2>&1 &
        pids[${i}]=$!
    done
    
    echo "Nodes are running! Logs in nodeN.log"
    echo "Press [ENTER] to stop all nodes."
    read
    echo "Stopping nodes..."
    for pid in ${pids[*]}; do
        kill $pid
    done
}

# Main selection
echo "---------------------------------"
echo " Decentralized P2P System Launcher"
echo "---------------------------------"
echo "1) Docker (Recommended)"
echo "2) Local (Node.js)"
echo "---------------------------------"
read -p "Enter choice [1/2]: " choice

if [ "$choice" == "1" ]; then
    run_docker
    # Attempt to open browser
    if command -v xdg-open &> /dev/null; then xdg-open http://localhost:8080; fi
elif [ "$choice" == "2" ]; then
    run_local
else
    echo "Invalid choice."
    exit 1
fi
