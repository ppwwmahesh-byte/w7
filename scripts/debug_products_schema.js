const pool = require('../db');

async function debugSchema() {
    const client = await pool.connect();
    try {
        console.log('Checking columns in products table...');

        const res = await client.query(`
      SELECT column_name, data_type 
      FROM information_schema.columns 
      WHERE table_name='products';
    `);

        console.log('Current Columns:', res.rows.map(r => r.column_name).join(', '));

    } catch (err) {
        console.error('Error:', err);
    } finally {
        client.release();
        pool.end();
    }
}

debugSchema();
