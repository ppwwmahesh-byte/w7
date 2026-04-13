const { Client } = require('pg');
const bcrypt = require('bcryptjs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const client = new Client({
    user: process.env.DB_USER,
    host: process.env.DB_HOST,
    database: process.env.DB_NAME,
    password: process.env.DB_PASSWORD,
    port: process.env.DB_PORT,
});

async function resetPassword() {
    try {
        await client.connect();
        console.log('Connected to database...');

        const username = 'hr';
        const newPassword = '22222222';

        const hashedPassword = await bcrypt.hash(newPassword, 10);

        console.log(`Resetting password for '${username}'...`);

        const res = await client.query(
            "UPDATE users SET password = $1 WHERE LOWER(username) = $2 RETURNING id, name",
            [hashedPassword, username]
        );

        if (res.rowCount > 0) {
            console.log(`✅ Password updated successfully for user ID: ${res.rows[0].id}`);
        } else {
            console.log('❌ User not found!');
        }

    } catch (err) {
        console.error('Error:', err);
    } finally {
        await client.end();
    }
}

resetPassword();
