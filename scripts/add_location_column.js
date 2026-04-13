const pool = require('../db');

async function addLocationColumn() {
    try {
        console.log('Checking for location column in products table...');
        const [columns] = await pool.query(`SHOW COLUMNS FROM products LIKE 'location'`);
        if (columns.length === 0) {
            console.log('Adding location column...');
            await pool.query(`ALTER TABLE products ADD COLUMN location VARCHAR(255) DEFAULT ''`);
            console.log('Successfully added location column.');
        } else {
            console.log('Location column already exists.');
        }
    } catch (error) {
        console.error('Error updating database schema:', error);
    } finally {
        process.exit();
    }
}

addLocationColumn();
