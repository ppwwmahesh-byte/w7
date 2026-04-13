const pool = require('./db');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

async function run() {
    // Login as admin
    const [rows] = await pool.query('SELECT id, name, username, role, password FROM users WHERE role = "admin" LIMIT 1');
    if (!rows.length) { console.log('No admin found'); process.exit(1); }

    const admin = rows[0];
    console.log('Admin found:', admin.username, admin.role);

    const token = jwt.sign(
        { id: admin.id, username: admin.username, role: admin.role },
        process.env.JWT_SECRET || 'fallback_secret_key',
        { expiresIn: '1h' }
    );

    console.log('\nToken:', token);
    console.log('\nTest this with:');
    const payload = JSON.stringify({ name: 'New Cashier', username: 'cashier_test_99', password: 'pass123', role: 'cashier' });
    console.log(`curl -s -X POST http://localhost:8080/api/auth/create-user -H "Content-Type: application/json" -H "Authorization: Bearer ${token}" -d '${payload}'`);

    process.exit(0);
}
run().catch(e => { console.error(e); process.exit(1); });
