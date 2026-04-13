const { Client } = require('pg');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const client = new Client({
    user: process.env.DB_USER,
    host: process.env.DB_HOST,
    database: process.env.DB_NAME,
    password: process.env.DB_PASSWORD,
    port: process.env.DB_PORT,
});

async function migrate() {
    try {
        await client.connect();
        console.log('Connected to database...');

        // Check if column exists
        const checkRes = await client.query(`
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_name='products' AND column_name='low_stock_threshold';
    `);

        if (checkRes.rows.length === 0) {
            console.log('Adding low_stock_threshold column...');
            await client.query(`
        ALTER TABLE products 
        ADD COLUMN low_stock_threshold INTEGER DEFAULT 10;
      `);
            console.log('Column added successfully!');
        } else {
            console.log('Column low_stock_threshold already exists.');
        }

        console.log('Migration complete.');
    } catch (err) {
        console.error('Migration failed:', err);
    } finally {
        await client.end();
    }
}

migrate();
