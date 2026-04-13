const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');
const envPath = fs.existsSync(path.join(__dirname, '.env'))
    ? path.join(__dirname, '.env')
    : path.join(__dirname, '../.env');
require('dotenv').config({ path: envPath });

async function initDB() {
    console.log('------------------------------------------------');
    console.log('🔄 INITIALIZING DATABASE...');
    console.log('------------------------------------------------');

    // Check if DATABASE_URL is set (Render provides this)
    const connectionString = process.env.DATABASE_URL;

    if (!connectionString) {
        console.error('❌ Error: DATABASE_URL is not defined in .env or environment variables.');
        console.log('   If running locally, make sure you have a .env file.');
        console.log('   If on Render, ensure the environment variable is set.');
        process.exit(1);
    }

    const pool = new Pool({
        connectionString: connectionString,
        ssl: {
            rejectUnauthorized: false // Required for Render Postgres
        }
    });

    try {
        try {
            // Try multiple paths for schema.sql
            const possiblePaths = [
                path.join(__dirname, 'schema.sql'),       // If script is in root
                path.join(__dirname, '../schema.sql')     // If script is in scripts/
            ];

            let schemaPath = null;
            for (const p of possiblePaths) {
                if (fs.existsSync(p)) {
                    schemaPath = p;
                    break;
                }
            }

            if (!schemaPath) {
                throw new Error(`schema.sql not found. Checked: ${possiblePaths.join(', ')}`);
            }

            const schemaSql = fs.readFileSync(schemaPath, 'utf8');

            console.log(`📂 Reading schema from: ${schemaPath}`);
            console.log(`⚡ Connecting to database...`);

            const client = await pool.connect();

            try {
                console.log(`🚀 Executing schema...`);
                await client.query(schemaSql);
                console.log('✅ Database initialized successfully!');
                console.log('   - Tables created/verified');
                console.log('   - Indexes created');
            } finally {
                client.release();
            }
        } catch (err) {
            console.error('❌ Database initialization failed:', err);
        } finally {
            await pool.end();
        }
    }

initDB();
