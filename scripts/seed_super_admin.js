const { Client } = require('pg');
const path = require('path');
const bcrypt = require('bcryptjs'); // Use bcryptjs as in other scripts
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const connectionConfig = process.env.DATABASE_URL
    ? {
        connectionString: process.env.DATABASE_URL,
        ssl: { rejectUnauthorized: false }
    }
    : {
        user: process.env.DB_USER,
        host: process.env.DB_HOST,
        database: process.env.DB_NAME,
        password: process.env.DB_PASSWORD,
        port: process.env.DB_PORT,
    };

const client = new Client(connectionConfig);

async function createSuperAdmin() {
    try {
        await client.connect();

        const username = 'mahesh';
        const password = 'Mpweasypos@';
        const hashedPassword = await bcrypt.hash(password, 10);
        const name = 'Super Admin';
        const role = 'super_admin';

        // Check if user exists
        const checkQuery = 'SELECT id FROM users WHERE username = $1';
        const checkRes = await client.query(checkQuery, [username]);

        if (checkRes.rows.length > 0) {
            console.log(`User ${username} already exists. Updating role and password...`);
            await client.query(
                'UPDATE users SET password = $1, role = $2 WHERE username = $3',
                [hashedPassword, role, username]
            );
        } else {
            console.log(`Creating user ${username}...`);
            await client.query(
                'INSERT INTO users (name, username, password, role) VALUES ($1, $2, $3, $4)',
                [name, username, hashedPassword, role]
            );
        }

        console.log('Super Admin configured successfully!');

    } catch (err) {
        console.error('Error configuring Super Admin:', err);
    } finally {
        await client.end();
    }
}

createSuperAdmin();
