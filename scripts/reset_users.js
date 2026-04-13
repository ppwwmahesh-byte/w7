const pool = require('../db');

async function resetUsers() {
    try {
        console.log('Resetting users table...');

        // Delete all users
        // RESTART IDENTITY resets the ID counter to 1
        await pool.query("TRUNCATE TABLE users RESTART IDENTITY CASCADE");

        console.log('✅ Users table cleared successfully.');
        console.log('You can now register a new Owner account.');
        process.exit(0);
    } catch (err) {
        console.error('❌ Reset failed:', err);
        process.exit(1);
    }
}

resetUsers();
