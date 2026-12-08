const express = require('express');
const mysql = require('mysql2');
const cors = require('cors');
const path = require('path');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const db = mysql.createPool({
    host: 'localhost',
    user: 'root',
    password: 'vibes,1314',
    database: 'campus_parking'
});

app.get('/api/occupancy', (req, res) => {
    db.query('SELECT * FROM vw_zone_occupancy', (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

app.get('/api/slots', (req, res) => {
    db.query('SELECT * FROM Parking_Slots ORDER BY zone_name, slot_number', (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

app.get('/api/active-logs', (req, res) => {
    const sql = `
        SELECT pl.log_id, v.license_plate, v.vehicle_type, ps.zone_name, ps.slot_number, pl.entry_time
        FROM Parking_Logs pl
        JOIN Vehicles v ON pl.vehicle_id = v.vehicle_id
        JOIN Parking_Slots ps ON pl.slot_id = ps.slot_id
        WHERE pl.status = 'ACTIVE'
        ORDER BY pl.entry_time DESC
    `;
    db.query(sql, (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

app.get('/api/payments', (req, res) => {
    const sql = `
        SELECT p.payment_id, v.license_plate, p.duration_minutes, p.amount, p.paid_at
        FROM Payments p
        JOIN Parking_Logs pl ON p.log_id = pl.log_id
        JOIN Vehicles v ON pl.vehicle_id = v.vehicle_id
        ORDER BY p.paid_at DESC
    `;
    db.query(sql, (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

app.post('/api/entry', (req, res) => {
    const { license_plate, vehicle_type, slot_id } = req.body;
    const findVehicle = 'SELECT vehicle_id FROM Vehicles WHERE license_plate = ?';

    db.query(findVehicle, [license_plate], (err, results) => {
        if (err) return res.status(500).json({ error: err.message });

        const insertLog = (vehicleId) => {
            db.query(
                'INSERT INTO Parking_Logs (vehicle_id, slot_id) VALUES (?, ?)',
                [vehicleId, slot_id],
                (err) => {
                    if (err) return res.status(500).json({ error: err.message });
                    res.json({ message: 'Vehicle entry logged successfully' });
                }
            );
        };

        if (results.length > 0) {
            insertLog(results[0].vehicle_id);
        } else {
            db.query(
                'INSERT INTO Vehicles (license_plate, vehicle_type) VALUES (?, ?)',
                [license_plate, vehicle_type],
                (err, insertRes) => {
                    if (err) return res.status(500).json({ error: err.message });
                    insertLog(insertRes.insertId);
                }
            );
        }
    });
});

app.post('/api/checkout/:logId', (req, res) => {
    db.query('CALL sp_checkout_vehicle(?)', [req.params.logId], (err) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ message: 'Vehicle checked out and billed' });
    });
});

app.listen(3000, () => {
    console.log('Server running on http://localhost:3000');
});