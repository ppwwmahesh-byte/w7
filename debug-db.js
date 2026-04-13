const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
    host: process.env.DB_HOST || 'localhost',
    port: process.env.DB_PORT || 5432,
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD,
    database: 'postgres', // Connect to default DB first
});

console.log('--- DB Diagnostic Tool ---');
console.log('Connecting to default "postgres" database to list all DBs...');

pool.connect()
    .then(client => {
        console.log('✅ Connected to "postgres" database!');
        return client.query('SELECT datname FROM pg_database WHERE datistemplate = false;')
            .then(res => {
                console.log('\n--- Available Databases ---');
                const dbs = res.rows.map(r => r.datname);
                dbs.forEach(db => console.log(` - ${db}`));

                console.log('\n---------------------------');
                const target = process.env.DB_NAME || 'mobilehub';
                if (dbs.includes(target)) {
                    console.log(`✅ Database "${target}" FOUND! Check your .env user/password.`);
                } else {
                    console.log(`❌ Database "${target}" NOT FOUND.`);
                    console.log(`👉 Please change DB_NAME in .env to one of the names listed above.`);
                }

                client.release();
                process.exit(0);
            });
    })
    .catch(err => {
        console.error('❌ Connection to "postgres" Failed!');
        console.error('Error:', err.message);
        console.error('Double check your Password in .env');
        process.exit(1);
    });
