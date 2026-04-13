const pool = require('../db');

async function migrate() {
    try {
        console.log('Starting Migration: Add Birthday Columns...');

        // 1. Add birthday to customers
        await pool.query(`
      ALTER TABLE customers 
      ADD COLUMN IF NOT EXISTS birthday DATE;
    `);
        console.log('✅ Added "birthday" to customers table.');

        // 2. Add birthday template settings to shop_settings
        await pool.query(`
      ALTER TABLE shop_settings 
      ADD COLUMN IF NOT EXISTS birthday_email_subject VARCHAR(255) DEFAULT 'Happy Birthday from MobileHub! 🎉',
      ADD COLUMN IF NOT EXISTS birthday_email_template TEXT DEFAULT 'Dear {name},\n\nHappy Birthday! We hope you have a fantastic day.\n\nBest Wishes,\nMobileHub Team';
    `);
        console.log('✅ Added birthday template fields to shop_settings table.');

        console.log('Migration Complete.');
        process.exit(0);
    } catch (err) {
        console.error('Migration Failed:', err);
        process.exit(1);
    }
}

migrate();
