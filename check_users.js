const pool = require('./db');
async function run() {
    const [rows] = await pool.query('SELECT id, name, username, role, email FROM users ORDER BY id LIMIT 20');
    console.log(JSON.stringify(rows, null, 2));
    process.exit(0);
}
run().catch(e => { console.error(e); process.exit(1); });
