const API = '';  // Same origin — backend serves this file

let selectedService = 'Groceries';
let selectedVehicle = 'car';
let baseFare = 79;
let currentOrderId = null;

const socket = io();

// Service selection
document.querySelectorAll('.service-card').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.service-card').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    selectedService = btn.dataset.service;
  });
});

// Vehicle selection
document.querySelectorAll('.vehicle-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.vehicle-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    selectedVehicle = btn.dataset.vehicle;
    baseFare = parseInt(btn.dataset.fare);
    calcPrice();
  });
});

document.getElementById('urgency').addEventListener('change', calcPrice);

function calcPrice() {
  const urgExtra = parseInt(document.getElementById('urgency').value) || 0;
  const pickup = document.getElementById('pickup').value;
  const dropoff = document.getElementById('dropoff').value;
  const distFee = (pickup && dropoff) ? 35 : 25;
  const total = baseFare + distFee + urgExtra;

  document.getElementById('dispBase').textContent = 'R' + baseFare;
  document.getElementById('dispDist').textContent = 'R' + distFee;
  document.getElementById('dispUrg').textContent = 'R' + urgExtra;
  document.getElementById('dispTotal').textContent = 'R' + total;
}

['pickup', 'dropoff'].forEach(id =>
  document.getElementById(id).addEventListener('input', calcPrice)
);

// Place order
document.getElementById('placeBtn').addEventListener('click', async () => {
  const pickup = document.getElementById('pickup').value.trim();
  const dropoff = document.getElementById('dropoff').value.trim();
  const custName = document.getElementById('custName').value.trim();
  const custPhone = document.getElementById('custPhone').value.trim();
  const urgExtra = parseInt(document.getElementById('urgency').value) || 0;
  const distFee = (pickup && dropoff) ? 35 : 25;
  const total = baseFare + distFee + urgExtra;
  const urgency = urgExtra > 0 ? 'express' : 'standard';

  if (!pickup || !dropoff || !custName) {
    document.getElementById('orderError').textContent = 'Please fill in all required fields.';
    return;
  }
  document.getElementById('orderError').textContent = '';

  const payload = {
    customer_name: custName,
    customer_phone: custPhone || 'N/A',
    service_type: selectedService,
    pickup_address: pickup,
    dropoff_address: dropoff,
    instructions: document.getElementById('instructions').value,
    vehicle: selectedVehicle,
    payment_method: document.getElementById('payment').value,
    urgency,
    base_fare: baseFare,
    distance_fee: distFee,
    urgency_fee: urgExtra,
    total_price: total
  };

  try {
    const res = await fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const order = await res.json();
    if (!res.ok) throw new Error(order.error);
    startTracking(order);
  } catch (err) {
    document.getElementById('orderError').textContent = 'Could not place order: ' + err.message;
  }
});

function startTracking(order) {
  currentOrderId = order.id;
  document.getElementById('orderSection').classList.add('hidden');
  document.getElementById('trackSection').classList.remove('hidden');
  document.getElementById('trackId').textContent = order.id;
  document.getElementById('trackService').textContent =
    `${order.service_type} • ${order.vehicle === 'bakkie' ? '🛻 Bakkie' : '🚗 Car'}`;
  document.getElementById('t-pending').textContent = formatTime(new Date());

  socket.emit('join_order', order.id);
}

// Listen for status updates
socket.on('order_status_changed', ({ orderId, status, driverName, vehicle, refundAmount, cancellationFee }) => {
  if (orderId !== currentOrderId) return;
  applyStatus(status, driverName, vehicle);

  if (status === 'cancelled') {
    let msg = '';
    if (refundAmount > 0) msg = `Refund: R${refundAmount} will be processed.`;
    else if (cancellationFee > 0) msg = `No refund — service fee R${cancellationFee} applies.`;
    document.getElementById('cancelMsg').textContent = msg;
    document.getElementById('cancelBtn').style.display = 'none';
  }
});

const STATUS_ORDER = ['pending', 'assigned', 'at_pickup', 'in_transit', 'delivered'];

function applyStatus(status, driverName, vehicle) {
  const badge = document.getElementById('trackBadge');
  const labels = {
    pending: 'Pending', assigned: 'Driver assigned',
    at_pickup: 'At pickup', in_transit: 'On the way',
    delivered: 'Delivered ✓', cancelled: 'Cancelled'
  };
  badge.textContent = labels[status] || status;
  badge.className = 'badge ' + (status === 'delivered' ? 'delivered' : status === 'cancelled' ? 'cancelled' : '');

  const idx = STATUS_ORDER.indexOf(status);
  STATUS_ORDER.forEach((s, i) => {
    const dot = document.getElementById('d-' + s);
    if (!dot) return;
    if (i < idx) { dot.className = 'dot done'; document.getElementById('t-' + s).textContent = formatTime(new Date()); }
    else if (i === idx) { dot.className = 'dot active'; document.getElementById('t-' + s).textContent = formatTime(new Date()); }
  });

  if (driverName && (status === 'assigned' || status === 'at_pickup' || status === 'in_transit')) {
    document.getElementById('driverCard').classList.remove('hidden');
    document.getElementById('driverName').textContent = driverName;
    document.getElementById('driverAvatar').textContent = driverName.split(' ').map(n => n[0]).join('').slice(0,2);
    document.getElementById('driverVehicle').textContent = vehicle || '';
  }

  // Hide cancel after in_transit
  if (status === 'in_transit' || status === 'delivered') {
    document.getElementById('cancelSection').style.display = 'none';
  }
}

// Cancel order
document.getElementById('cancelBtn').addEventListener('click', async () => {
  if (!currentOrderId) return;
  if (!confirm('Are you sure you want to cancel this order?')) return;

  const res = await fetch(`/api/orders/${currentOrderId}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status: 'cancelled' })
  });
  const data = await res.json();
  applyStatus('cancelled');

  let msg = '';
  if (data.refundAmount > 0) msg = `Refund of R${data.refundAmount} will be processed.`;
  else msg = 'No refund applies at this stage.';
  document.getElementById('cancelMsg').textContent = msg;
  document.getElementById('cancelBtn').style.display = 'none';
});

document.getElementById('newOrderBtn').addEventListener('click', () => {
  currentOrderId = null;
  document.getElementById('trackSection').classList.add('hidden');
  document.getElementById('orderSection').classList.remove('hidden');
  document.getElementById('cancelBtn').style.display = '';
  document.getElementById('cancelMsg').textContent = '';
  document.getElementById('cancelSection').style.display = '';
  STATUS_ORDER.forEach(s => {
    const dot = document.getElementById('d-' + s);
    if (dot) dot.className = 'dot';
    const t = document.getElementById('t-' + s);
    if (t) t.textContent = s === 'assigned' ? 'Waiting...' : 'Pending';
  });
  document.getElementById('driverCard').classList.add('hidden');
});

function formatTime(d) {
  return d.toLocaleTimeString('en-ZA', { hour: '2-digit', minute: '2-digit' });
}

calcPrice();
