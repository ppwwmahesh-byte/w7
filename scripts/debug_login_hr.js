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

async function checkLogin() {
    try {
        await client.connect();
        console.log('Connected to database...');

        const username = 'hr';
        const password = '22222222'; // The password user is trying

        console.log(`Checking user: ${username}`);

        const res = await client.query("SELECT * FROM users WHERE LOWER(username) = $1", [username]);

        if (res.rows.length === 0) {
            console.log('❌ User NOT found in database!');
        } else {
            const user = res.rows[0];
            console.log('✅ User FOUND:');
            console.log(`   ID: ${user.id}`);
            console.log(`   Name: ${user.name}`);
            console.log(`   Username: ${user.username}`);
            console.log(`   Role: ${user.role}`);
            console.log(`   Stored Hash: ${user.password.substring(0, 10)}...`);

            const match = await bcrypt.compare(password, user.password);
            console.log(`\nPassword Check ('${password}'):`);
            if (match) {
                console.log('✅ Password MATCHES!');
            } else {
                console.log('❌ Password DOES NOT MATCH!');

                // Let's verify what the hash SHOULD be
                const newHash = await bcrypt.hash(password, 10);
                console.log(`   Expected Hash for '${password}': ${newHash.substring(0, 10)}...`);
            }
        }

    } catch (err) {
        console.error('Error:', err);
    } finally {
        await client.end();
    }
}

checkLogin();
