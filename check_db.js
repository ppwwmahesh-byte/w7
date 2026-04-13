const pool = require('./db');
async function check() {
    try {
        const [rows] = await pool.query('DESCRIBE categories');
        console.log(JSON.stringify(rows, null, 2));
    } catch (err) {
        console.error(err);
    } finally {
        process.exit(0);
    }
}
check();
