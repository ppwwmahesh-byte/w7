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

        // Add bill_config column if not exists
        await client.query(`
            ALTER TABLE shop_settings 
            ADD COLUMN IF NOT EXISTS bill_config JSONB DEFAULT '{}'::jsonb;
        `);

        console.log('Added bill_config column to shop_settings');

    } catch (err) {
        console.error('Migration failed:', err);
    } finally {
        await client.end();
    }
}

migrate();
