const pool = require('../db');
const bcrypt = require('bcryptjs');

async function checkAdmin() {
    try {
        const [users] = await pool.query('SELECT * FROM users WHERE role = "admin" OR username = "admin"');
        console.log('Admin users in DB:', users.length);

        if (users.length > 0) {
            console.log('Found admin user(s):');
            users.forEach(u => console.log(`- ID: ${u.id}, Username: ${u.username}, Role: ${u.role}, Password Hash: ${u.password}`));

            // Re-create the password for the first admin to be 'admin123' to ensure they can log in
            const newPassword = 'admin'; // default to 'admin' to make it easy
            let salt;
            let hash;

            try {
                salt = await bcrypt.genSalt(10);
                hash = await bcrypt.hash(newPassword, salt);
            } catch (e) {
                // perhaps bcrypt instead of bcryptjs
                const bcrypt2 = require('bcrypt');
                salt = await bcrypt2.genSalt(10);
                hash = await bcrypt2.hash(newPassword, salt);
            }

            await pool.query('UPDATE users SET password = ? WHERE id = ?', [hash, users[0].id]);
            console.log(`\nPassword for '${users[0].username}' has been reset to: ${newPassword}`);

        } else {
            console.log('No admin user found. Creating one...');
            const newPassword = 'admin';
            let salt;
            let hash;

            try {
                salt = await bcrypt.genSalt(10);
                hash = await bcrypt.hash(newPassword, salt);
            } catch (e) {
                const bcrypt2 = require('bcrypt');
                salt = await bcrypt2.genSalt(10);
                hash = await bcrypt2.hash(newPassword, salt);
            }

            await pool.query('INSERT IGNORE INTO users (username, password, role) VALUES (?, ?, ?)', ['admin', hash, 'admin']);
            console.log(`Created new admin user. Username: admin, Password: ${newPassword}`);
        }
    } catch (err) {
        console.error('Error checking admin:', err);
    } finally {
        process.exit();
    }
}

checkAdmin();
