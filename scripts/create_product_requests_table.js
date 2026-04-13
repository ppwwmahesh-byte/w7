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

        const query = `
            CREATE TABLE IF NOT EXISTS product_change_requests (
                id SERIAL PRIMARY KEY,
                request_type VARCHAR(50) NOT NULL, -- 'DELETE', 'UPDATE_STOCK'
                product_id INTEGER REFERENCES products(id) ON DELETE CASCADE,
                requested_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
                reason TEXT,
                new_quantity INTEGER, -- Null for DELETE requests
                stock_to_remove INTEGER, -- For partial reductions
                status VARCHAR(20) DEFAULT 'PENDING', -- 'PENDING', 'APPROVED', 'REJECTED'
                admin_comment TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );
        `;

        await client.query(query);
        console.log('product_change_requests table created successfully!');

    } catch (err) {
        console.error('Migration failed:', err);
    } finally {
        await client.end();
    }
}

migrate();
