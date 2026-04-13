const pool = require('../db');

async function migrate() {
    const client = await pool.connect();
    try {
        console.log('Starting migration: Add low_stock_threshold column to products table...');

        // Check if column exists
        const res = await client.query(`
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_name='products' AND column_name='low_stock_threshold';
    `);

        if (res.rows.length === 0) {
            console.log('Column "low_stock_threshold" not found. Adding it now...');
            await client.query(`
        ALTER TABLE products 
        ADD COLUMN low_stock_threshold INTEGER DEFAULT 10;
      `);
            console.log('Successfully added "low_stock_threshold" column.');
        } else {
            console.log('Column "low_stock_threshold" already exists. Skipping.');
        }

    } catch (err) {
        console.error('Migration failed:', err);
    } finally {
        client.release();
        pool.end(); // Close pool to exit script
    }
}

migrate();
