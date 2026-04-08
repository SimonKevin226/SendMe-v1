const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const path = require('path');

const ordersRouter = require('./routes/orders');
const driversRouter = require('./routes/drivers');
const { initDb } = require('./models/db');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*' }
});

app.use(cors());
app.use(express.json());

// Serve static frontends
app.use('/customer', express.static(path.join(__dirname, '../customer-app')));
app.use('/driver', express.static(path.join(__dirname, '../driver-app')));

// Attach io to every request so routes can emit events
app.use((req, res, next) => {
  req.io = io;
  next();
});

// API routes
app.use('/api/orders', ordersRouter);
app.use('/api/drivers', driversRouter);

// Health check
app.get('/api/health', (req, res) => res.json({ status: 'ok', time: new Date() }));

// Socket.io real-time events
io.on('connection', (socket) => {
  console.log('Client connected:', socket.id);

  socket.on('join_order', (orderId) => {
    socket.join(`order_${orderId}`);
    console.log(`Socket ${socket.id} joined room order_${orderId}`);
  });

  socket.on('driver_update_status', ({ orderId, status, driverName, vehicle }) => {
    io.to(`order_${orderId}`).emit('order_status_changed', {
      orderId, status, driverName, vehicle, updatedAt: new Date()
    });
  });

  socket.on('disconnect', () => {
    console.log('Client disconnected:', socket.id);
  });
});

// Init DB and start
initDb();
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`\nSendMe server running at http://localhost:${PORT}`);
  console.log(`  Customer app: http://localhost:${PORT}/customer`);
  console.log(`  Driver app:   http://localhost:${PORT}/driver\n`);
});
