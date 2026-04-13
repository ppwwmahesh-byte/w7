const pool = require('../db');

async function migrate() {
    try {
        console.log('Starting Migration: Add Birthday Enable Toggle...');

        await pool.query(`
      ALTER TABLE shop_settings 
      ADD COLUMN IF NOT EXISTS birthday_email_enabled BOOLEAN DEFAULT FALSE;
    `);
        console.log('✅ Added "birthday_email_enabled" to shop_settings.');

        console.log('Migration Complete.');
        process.exit(0);
    } catch (err) {
        console.error('Migration Failed:', err);
        process.exit(1);
    }
}

migrate();
