const express = require('express');
const router = express.Router();
const { getAllDrivers, updateDriver } = require('../models/db');

router.get('/', (req, res) => {
  res.json(getAllDrivers());
});

router.patch('/:id/status', (req, res) => {
  const { status } = req.body;
  const driver = updateDriver(req.params.id, { status });
  if (!driver) return res.status(404).json({ error: 'Driver not found' });
  req.io.emit('driver_status_changed', driver);
  res.json(driver);
});

module.exports = router;
