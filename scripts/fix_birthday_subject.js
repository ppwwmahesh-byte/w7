const pool = require('../db');

async function fixSubject() {
    try {
        console.log('Fixing Birthday Subject...');

        // Force update the subject to the new dynamic format
        await pool.query(`
      UPDATE shop_settings 
      SET birthday_email_subject = 'Happy Birthday from {shop_name}! 🎉'
      WHERE id = 1;
    `);

        console.log('✅ Updated birthday subject to use {shop_name} placeholder.');

        process.exit(0);
    } catch (err) {
        console.error('Failed:', err);
        process.exit(1);
    }
}

fixSubject();
