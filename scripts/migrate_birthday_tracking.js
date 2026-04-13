const pool = require('../db');

async function migrate() {
    try {
        console.log('Starting Migration: Add Last Birthday Wish Year...');

        await pool.query(`
      ALTER TABLE customers 
      ADD COLUMN IF NOT EXISTS last_birthday_wish_year INTEGER DEFAULT 0;
    `);
        console.log('✅ Added "last_birthday_wish_year" to customers table.');

        console.log('Migration Complete.');
        process.exit(0);
    } catch (err) {
        console.error('Migration Failed:', err);
        process.exit(1);
    }
}

migrate();
