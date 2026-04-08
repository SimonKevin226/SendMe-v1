const fs = require('fs');
const path = require('path');

const DB_PATH = path.join(__dirname, '../sendme-db.json');

const DEFAULT = {
  orders: [],
  drivers: [
    { id: 'driver-001', name: 'Thabo M.', phone: '071-000-0001', vehicle_type: 'bakkie', plate: 'GP 12-34 AB', status: 'available', total_earnings: 0 },
    { id: 'driver-002', name: 'Sipho K.', phone: '082-000-0002', vehicle_type: 'car',    plate: 'GP 56-78 CD', status: 'available', total_earnings: 0 }
  ]
};

function initDb() {
  if (!fs.existsSync(DB_PATH)) {
    fs.writeFileSync(DB_PATH, JSON.stringify(DEFAULT, null, 2));
    console.log('✅ Database created at', DB_PATH);
  } else {
    console.log('✅ Database ready at', DB_PATH);
  }
}

function getDb() {
  if (!fs.existsSync(DB_PATH)) initDb();
  return JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
}

function saveDb(data) {
  fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2));
}

function getAllOrders() {
  return getDb().orders.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
}

function getOrderById(id) {
  return getDb().orders.find(o => o.id === id) || null;
}

function createOrder(order) {
  const db = getDb();
  db.orders.push(order);
  saveDb(db);
  return order;
}

function updateOrder(id, fields) {
  const db = getDb();
  const idx = db.orders.findIndex(o => o.id === id);
  if (idx === -1) return null;
  db.orders[idx] = { ...db.orders[idx], ...fields, updated_at: new Date().toISOString() };
  saveDb(db);
  return db.orders[idx];
}

function getAllDrivers() {
  return getDb().drivers;
}

function updateDriver(id, fields) {
  const db = getDb();
  const idx = db.drivers.findIndex(d => d.id === id);
  if (idx === -1) return null;
  db.drivers[idx] = { ...db.drivers[idx], ...fields };
  saveDb(db);
  return db.drivers[idx];
}

module.exports = { initDb, getDb, getAllOrders, getOrderById, createOrder, updateOrder, getAllDrivers, updateDriver };
