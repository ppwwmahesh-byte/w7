const pool = require('../db');
async function check() {
    const res = await pool.query('SELECT birthday_email_subject FROM shop_settings WHERE id=1');
    console.log('CURRENT VALUE:', res.rows[0].birthday_email_subject);
    process.exit(0);
}
check();
