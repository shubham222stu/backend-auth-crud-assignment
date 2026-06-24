const express = require('express');
const cors = require('cors');
const http = require('http');
const WebSocket = require('ws');
const path = require('path');
const { db, initDb } = require('./db');

const app = express();
const port = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// Serve static assets (images)
app.use(express.static(path.join(__dirname, 'public')));

// Create HTTP server
const server = http.createServer(app);

// Create WebSocket server
const wss = new WebSocket.Server({ server });

let cachedDishesStr = '';

// Helper to query all dishes as standard JS objects
function getAllDishes() {
  return new Promise((resolve, reject) => {
    db.all("SELECT * FROM dishes", [], (err, rows) => {
      if (err) return reject(err);
      
      // Map database 0/1 to boolean for API/Frontend
      const dishes = rows.map(row => ({
        dishId: row.dishId,
        dishName: row.dishName,
        imageUrl: row.imageUrl,
        isPublished: row.isPublished === 1
      }));
      resolve(dishes);
    });
  });
}

// Broadcast the current state to all connected WS clients
async function broadcastState() {
  try {
    const dishes = await getAllDishes();
    const dishesStr = JSON.stringify({ type: 'UPDATE_DISHES', data: dishes });
    
    // Only broadcast if the state has actually changed
    if (dishesStr !== cachedDishesStr) {
      cachedDishesStr = dishesStr;
      console.log('Database change detected, broadcasting updated list of dishes...');
      wss.clients.forEach(client => {
        if (client.readyState === WebSocket.OPEN) {
          client.send(dishesStr);
        }
      });
    }
  } catch (err) {
    console.error('Error broadcasting state:', err.message);
  }
}

// REST API Routes

// 1. Fetch all dishes
app.get('/api/dishes', async (req, res) => {
  try {
    const dishes = await getAllDishes();
    res.json(dishes);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 2. Toggle publication status of a dish
app.patch('/api/dishes/:id/toggle', (req, res) => {
  const dishId = req.params.id;
  
  db.get("SELECT isPublished FROM dishes WHERE dishId = ?", [dishId], (err, row) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!row) return res.status(404).json({ error: 'Dish not found' });
    
    const newStatus = row.isPublished === 1 ? 0 : 1;
    
    db.run("UPDATE dishes SET isPublished = ? WHERE dishId = ?", [newStatus, dishId], function(err) {
      if (err) return res.status(500).json({ error: err.message });
      
      console.log(`Dish ${dishId} isPublished toggled to ${newStatus === 1 ? 'true' : 'false'} via API`);
      
      // Query the updated dish to return it
      db.get("SELECT * FROM dishes WHERE dishId = ?", [dishId], async (err, updatedRow) => {
        if (err) return res.status(500).json({ error: err.message });
        
        const updatedDish = {
          dishId: updatedRow.dishId,
          dishName: updatedRow.dishName,
          imageUrl: updatedRow.imageUrl,
          isPublished: updatedRow.isPublished === 1
        };
        
        res.json(updatedDish);
        
        // Immediately broadcast updates to all clients
        await broadcastState();
      });
    });
  });
});

// WS client connection handler
wss.on('connection', async (ws) => {
  console.log('New WebSocket client connected.');
  
  try {
    // Send current state immediately on connection
    const dishes = await getAllDishes();
    ws.send(JSON.stringify({ type: 'INITIAL_STATE', data: dishes }));
  } catch (err) {
    console.error('Error sending initial state:', err.message);
  }
  
  ws.on('close', () => {
    console.log('WebSocket client disconnected.');
  });
});

// Background DB poll: checks database state every 1 second
setInterval(async () => {
  await broadcastState();
}, 1000);

// Initialize DB and start server
initDb()
  .then(() => {
    server.listen(port, () => {
      console.log(`Server running on http://localhost:${port}`);
    });
  })
  .catch(err => {
    console.error("Failed to initialize database:", err);
    process.exit(1);
  });
