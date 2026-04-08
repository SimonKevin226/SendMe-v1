const socket = io();
let activeOrder = null;
let todayJobs = 0;
let todayEarnings = 0;

// Load existing pending orders on start
async function loadOrders() {
  const res = await fetch('/api/orders');
  const orders = await res.json();
  const pending = orders.filter(o => o.status === 'pending');
  pending.forEach(addOrderCard);
  updateActiveCount(orders.filter(o => ['assigned','at_pickup','in_transit'].includes(o.status)).length);
}

function updateActiveCount(n) {
  document.getElementById('activeCount').textContent = n;
}

// Socket: new order arrives
socket.on('new_order', (order) => {
  if (order.status === 'pending') {
    addOrderCard(order);
    document.getElementById('emptyMsg').style.display = 'none';
  }
});

socket.on('order_updated', (order) => {
  const card = document.getElementById('card-' + order.id);
  if (card && order.status !== 'pending') card.remove();
  checkEmpty();
});

function addOrderCard(order) {
  document.getElementById('emptyMsg').style.display = 'none';
  const existing = document.getElementById('card-' + order.id);
  if (existing) return;

  const div = document.createElement('div');
  div.className = 'order-card';
  div.id = 'card-' + order.id;
  div.innerHTML = `
    <div class="order-card-head">
      <div>
        <strong>${order.id}</strong>
        <div class="order-meta">${order.service_type} · ${order.vehicle === 'bakkie' ? '🛻 Bakkie' : '🚗 Car'} · ${order.urgency}</div>
      </div>
      <div class="order-price">R${order.total_price}</div>
    </div>
    <div class="order-route">
      <strong>Pickup:</strong> ${order.pickup_address}<span class="arrow">→</span><strong>Drop:</strong> ${order.dropoff_address}
    </div>
    <div class="order-meta" style="margin-bottom:10px">${order.instructions || 'No special instructions'}</div>
    <div class="order-meta" style="margin-bottom:10px">Payment: <strong>${order.payment_method === 'cash' ? '💵 Cash' : '💳 Card (Yoco)'}</strong></div>
    <button class="accept-btn" onclick="acceptOrder('${order.id}', this)">Accept job →</button>
  `;
  document.getElementById('ordersList').prepend(div);
}

async function acceptOrder(orderId, btn) {
  if (activeOrder) {
    alert('You already have an active job. Complete it first.');
    return;
  }

  btn.disabled = true;
  btn.textContent = 'Accepting...';

  const driverName = 'Thabo M.';       // In production, get from driver login
  const driverVehicle = '🛻 Bakkie · GP 12-34 AB';

  const res = await fetch(`/api/orders/${orderId}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status: 'assigned', driver_name: driverName, driver_vehicle: driverVehicle })
  });
  const order = await res.json();

  // Remove from list
  document.getElementById('card-' + orderId)?.remove();
  checkEmpty();

  activeOrder = order;
  showActiveJob(order);
  updateActiveCount(1);
}

function showActiveJob(order) {
  document.getElementById('activeJobSection').classList.remove('hidden');
  document.getElementById('activeId').textContent = order.id;
  document.getElementById('activeService').textContent = `${order.service_type} · ${order.vehicle === 'bakkie' ? '🛻 Bakkie' : '🚗 Car'}`;
  document.getElementById('activePickup').textContent = order.pickup_address;
  document.getElementById('activeDropoff').textContent = order.dropoff_address;
  document.getElementById('activeInstructions').textContent = order.instructions || '—';
  document.getElementById('activeCustomer').textContent = `${order.customer_name} · ${order.customer_phone}`;
  document.getElementById('activePayment').textContent = order.payment_method === 'cash' ? '💵 Cash on delivery' : '💳 Card (Yoco)';
  document.getElementById('activeFare').textContent = `R${order.total_price}`;
  document.getElementById('activeBadge').textContent = 'Assigned';
  document.getElementById('activeBadge').className = 'badge';

  // Reset buttons
  document.getElementById('btnAtPickup').disabled = false;
  document.getElementById('btnInTransit').disabled = true;
  document.getElementById('btnDelivered').disabled = true;
}

document.getElementById('btnAtPickup').addEventListener('click', async () => {
  if (!activeOrder) return;
  await updateStatus('at_pickup');
  document.getElementById('btnAtPickup').disabled = true;
  document.getElementById('btnInTransit').disabled = false;
  document.getElementById('activeBadge').textContent = 'At pickup';
});

document.getElementById('btnInTransit').addEventListener('click', async () => {
  if (!activeOrder) return;
  await updateStatus('in_transit');
  document.getElementById('btnInTransit').disabled = true;
  document.getElementById('btnDelivered').disabled = false;
  document.getElementById('activeBadge').textContent = 'In transit';
  document.getElementById('activeBadge').className = 'badge in_transit';
});

document.getElementById('btnDelivered').addEventListener('click', async () => {
  if (!activeOrder) return;
  await updateStatus('delivered');
  document.getElementById('btnDelivered').disabled = true;
  document.getElementById('activeBadge').textContent = 'Delivered ✓';
  document.getElementById('activeBadge').className = 'badge delivered';

  todayJobs++;
  todayEarnings += activeOrder.total_price;
  document.getElementById('todayJobs').textContent = todayJobs;
  document.getElementById('todayEarnings').textContent = 'R' + todayEarnings;

  setTimeout(() => {
    document.getElementById('activeJobSection').classList.add('hidden');
    activeOrder = null;
    updateActiveCount(0);
  }, 3000);
});

async function updateStatus(status) {
  await fetch(`/api/orders/${activeOrder.id}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      status,
      driver_name: activeOrder.driver_name,
      driver_vehicle: activeOrder.driver_vehicle
    })
  });
}

// Online/offline toggle
document.getElementById('onlineToggle').addEventListener('change', (e) => {
  document.getElementById('onlineLabel').textContent = e.target.checked ? 'Online' : 'Offline';
});

function checkEmpty() {
  const cards = document.querySelectorAll('.order-card');
  document.getElementById('emptyMsg').style.display = cards.length === 0 ? 'block' : 'none';
}

loadOrders();
