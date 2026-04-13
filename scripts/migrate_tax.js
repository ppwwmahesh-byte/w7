const pool = require('../db');

async function migrate() {
    console.log('Starting Tax Management migrations...');
    let client;
    try {
        client = await pool.getConnection();

        // 1. Add tax_amount to supplier_bills if it doesn't exist
        const [columns] = await client.query('SHOW COLUMNS FROM supplier_bills LIKE "tax_amount"');
        if (columns.length === 0) {
            console.log('Adding tax_amount to supplier_bills...');
            await client.query('ALTER TABLE supplier_bills ADD COLUMN tax_amount DECIMAL(15,2) DEFAULT 0.00 AFTER total_amount');
        }

        // 2. Create tax_settlements table
        console.log('Creating tax_settlements table...');
        await client.query(`
            CREATE TABLE IF NOT EXISTS tax_settlements (
                id INT AUTO_INCREMENT PRIMARY KEY,
                amount DECIMAL(15,2) NOT NULL,
                period_start DATE NOT NULL,
                period_end DATE NOT NULL,
                payment_date DATE NOT NULL,
                status VARCHAR(20) DEFAULT 'paid',
                notes TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);

        console.log('Migrations completed successfully!');
    } catch (err) {
        console.error('Migration failed:', err);
    } finally {
        if (client) client.release();
        process.exit();
    }
}

migrate();
