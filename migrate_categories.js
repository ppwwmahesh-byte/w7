const pool = require('./db');
async function migrate() {
    try {
        // Add the missing specs column
        await pool.query('ALTER TABLE categories ADD COLUMN specs JSON NULL');
        console.log('✅ Added specs column to categories table');
    } catch (err) {
        if (err.code === 'ER_DUP_FIELDNAME') {
            console.log('Column already exists');
        } else {
            console.error('Error adding column:', err.message);
        }
    } finally {
        process.exit(0);
    }
}
migrate();
