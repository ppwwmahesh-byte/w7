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

        const createTableQuery = `
            CREATE TABLE IF NOT EXISTS shop_settings (
                id SERIAL PRIMARY KEY,
                name VARCHAR(255) DEFAULT 'MobileHub',
                phone VARCHAR(50),
                email VARCHAR(255),
                address TEXT,
                admin_private_email VARCHAR(255),
                business_logo_data_url TEXT,
                tax_rate NUMERIC(5, 2) DEFAULT 0,
                default_discount NUMERIC(5, 2) DEFAULT 0,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );
        `;

        await client.query(createTableQuery);
        console.log('shop_settings table created successfully!');

        // Insert default row if empty
        const startCheck = await client.query('SELECT COUNT(*) FROM shop_settings');
        if (parseInt(startCheck.rows[0].count) === 0) {
            await client.query(`
                INSERT INTO shop_settings (name, phone, email, address, tax_rate, default_discount)
                VALUES ($1, $2, $3, $4, $5, $6)
            `, ['MobileHub', '+94 11 234 5678', 'info@mobilehub.lk', 'Colombo, Sri Lanka', 0, 0]);
            console.log('Default shop settings inserted.');
        }

    } catch (err) {
        console.error('Migration failed:', err);
    } finally {
        await client.end();
        console.log('Migration complete.');
    }
}

migrate();
