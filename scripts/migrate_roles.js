const pool = require('../db');

async function migrateRoles() {
    try {
        console.log('Starting role migration...');

        // 1. Update 'admin' to 'owner'
        const resOwner = await pool.query(
            "UPDATE users SET role = 'owner' WHERE role = 'admin'"
        );
        console.log(`Updated ${resOwner.rowCount} admins to owners.`);

        // 2. Update 'user' to 'customer'
        const resCustomer = await pool.query(
            "UPDATE users SET role = 'customer' WHERE role = 'user'"
        );
        console.log(`Updated ${resCustomer.rowCount} users to customers.`);

        console.log('Role migration complete.');
        process.exit(0);
    } catch (err) {
        console.error('Migration failed:', err);
        process.exit(1);
    }
}

migrateRoles();
