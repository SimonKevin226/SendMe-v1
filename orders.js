const express = require('express');
const router = express.Router();
const { getAllOrders, getOrderById, createOrder, updateOrder } = require('../models/db');

function genId() {
  return 'SM-' + Math.random().toString(36).substr(2, 6).toUpperCase();
}

// GET all orders
router.get('/', (req, res) => {
  res.json(getAllOrders());
});

// GET single order
router.get('/:id', (req, res) => {
  const order = getOrderById(req.params.id);
  if (!order) return res.status(404).json({ error: 'Order not found' });
  res.json(order);
});

// POST create new order
router.post('/', (req, res) => {
  const {
    customer_name, customer_phone, service_type,
    pickup_address, dropoff_address, instructions,
    vehicle, payment_method, urgency,
    base_fare, distance_fee, urgency_fee, total_price
  } = req.body;

  if (!customer_name || !pickup_address || !dropoff_address) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  const order = {
    id: genId(),
    customer_name, customer_phone: customer_phone || 'N/A',
    service_type, pickup_address, dropoff_address,
    instructions: instructions || '',
    vehicle, payment_method,
    urgency: urgency || 'standard',
    base_fare: base_fare || 79,
    distance_fee: distance_fee || 25,
    urgency_fee: urgency_fee || 0,
    total_price: total_price || 104,
    status: 'pending',
    driver_name: null,
    driver_vehicle: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  };

  createOrder(order);
  req.io.emit('new_order', order);
  res.status(201).json(order);
});

// PATCH update status
router.patch('/:id/status', (req, res) => {
  const { status, driver_name, driver_vehicle } = req.body;
  const order = getOrderById(req.params.id);
  if (!order) return res.status(404).json({ error: 'Order not found' });

  // Cancellation fee logic
  let refundAmount = 0;
  let cancellationFee = 0;
  if (status === 'cancelled') {
    if (order.status === 'pending') {
      refundAmount = order.total_price;
    } else if (order.status === 'assigned') {
      cancellationFee = 30;
      refundAmount = order.total_price - 30;
    } else if (order.status === 'at_pickup') {
      cancellationFee = Math.round(order.total_price * 0.4);
      refundAmount = order.total_price - cancellationFee;
    } else if (order.status === 'in_transit') {
      cancellationFee = order.total_price;
      refundAmount = 0;
    }
  }

  const updated = updateOrder(req.params.id, {
    status,
    ...(driver_name && { driver_name }),
    ...(driver_vehicle && { driver_vehicle })
  });

  req.io.to(`order_${req.params.id}`).emit('order_status_changed', {
    orderId: req.params.id, status,
    driverName: updated.driver_name,
    vehicle: updated.driver_vehicle,
    refundAmount, cancellationFee,
    updatedAt: new Date()
  });

  req.io.emit('order_updated', updated);
  res.json({ ...updated, refundAmount, cancellationFee });
});

module.exports = router;
