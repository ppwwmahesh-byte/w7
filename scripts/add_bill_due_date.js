const pool = require('../db');

async function addDueDateColumn() {
    const client = await pool.connect();
    try {
        console.log('Checking supplier_bills table...');

        // Check if due_date column exists
        const checkResult = await client.query(`
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_name = 'supplier_bills' AND column_name = 'due_date'
    `);

        if (checkResult.rows.length === 0) {
            console.log('Adding due_date column...');
            await client.query(`
        ALTER TABLE supplier_bills 
        ADD COLUMN due_date DATE
      `);
            console.log('✓ due_date column added successfully');
        } else {
            console.log('✓ due_date column already exists');
        }

    } catch (err) {
        console.error('Error:', err);
    } finally {
        client.release();
        pool.end();
    }
}

addDueDateColumn();
