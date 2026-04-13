const pool = require('../db');

async function checkUserRole() {
    const client = await pool.connect();
    try {
        console.log('Checking users...');

        const res = await client.query(`SELECT id, username, role FROM users`);
        console.table(res.rows);

    } catch (err) {
        console.error('Error:', err);
    } finally {
        client.release();
        pool.end();
    }
}

checkUserRole();
