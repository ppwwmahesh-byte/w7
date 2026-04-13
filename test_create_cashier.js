const pool = require('./db');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const http = require('http');

async function run() {
    // Get admin user and generate token
    const [rows] = await pool.query('SELECT id, name, username, role FROM users WHERE role = "admin" LIMIT 1');
    if (!rows.length) { console.log('No admin found'); process.exit(1); }

    const admin = rows[0];
    const token = jwt.sign(
        { id: admin.id, username: admin.username, role: admin.role },
        process.env.JWT_SECRET || 'fallback_secret_key',
        { expiresIn: '1h' }
    );

    // Test create-user
    const body = JSON.stringify({ name: 'Final Test Cashier', username: 'finaltest_cashier_77', password: 'pass1234', role: 'cashier' });

    const options = {
        hostname: 'localhost',
        port: 8080,
        path: '/api/auth/create-user',
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`,
            'Content-Length': Buffer.byteLength(body)
        }
    };

    const req = http.request(options, (res) => {
        let data = '';
        res.on('data', chunk => data += chunk);
        res.on('end', () => {
            console.log('STATUS:', res.statusCode);
            console.log('RESPONSE:', JSON.parse(data));
            process.exit(0);
        });
    });
    req.on('error', e => { console.error('Error:', e); process.exit(1); });
    req.write(body);
    req.end();
}

run().catch(e => { console.error(e); process.exit(1); });
