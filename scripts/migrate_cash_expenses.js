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

        // Create cash_flows table
        const createCashFlowsQuery = `
            CREATE TABLE IF NOT EXISTS cash_flows (
                id SERIAL PRIMARY KEY,
                type VARCHAR(10) NOT NULL, -- 'IN' or 'OUT'
                amount NUMERIC(15, 2) NOT NULL DEFAULT 0,
                description TEXT,
                performed_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );
        `;
        await client.query(createCashFlowsQuery);
        console.log('cash_flows table created successfully!');

        // Create expenses table
        const createExpensesQuery = `
            CREATE TABLE IF NOT EXISTS expenses (
                id SERIAL PRIMARY KEY,
                description TEXT NOT NULL,
                amount NUMERIC(15, 2) NOT NULL DEFAULT 0,
                category VARCHAR(100),
                is_paid BOOLEAN DEFAULT TRUE,
                payment_method VARCHAR(50), -- 'CASH', 'CHEQUE', 'CARD' (nullable if unpaid)
                due_date DATE, -- Nullable if paid immediately
                reference_no VARCHAR(100),
                status VARCHAR(20) DEFAULT 'paid', -- 'pending', 'paid', 'overdue'
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );
        `;
        await client.query(createExpensesQuery);
        console.log('expenses table created successfully!');

    } catch (err) {
        console.error('Migration failed:', err);
    } finally {
        await client.end();
        console.log('Migration complete.');
    }
}

migrate();
