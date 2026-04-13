const pool = require('../db');

async function createOtpTable() {
    try {
        console.log('Creating otp_codes table...');

        await pool.query(`
            CREATE TABLE IF NOT EXISTS otp_codes (
                id SERIAL PRIMARY KEY,
                email VARCHAR(255) NOT NULL,
                code VARCHAR(6) NOT NULL,
                expires_at TIMESTAMP NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );
        `);

        // Index for faster lookups
        await pool.query(`CREATE INDEX IF NOT EXISTS idx_otp_email ON otp_codes(email);`);

        console.log('✅ otp_codes table created successfully');
    } catch (error) {
        console.error('❌ Error creating table:', error);
    } finally {
        pool.end();
    }
}

createOtpTable();
