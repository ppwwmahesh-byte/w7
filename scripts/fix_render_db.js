const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');

// Try to load .env from multiple locations
const envPath = fs.existsSync(path.join(__dirname, '.env'))
    ? path.join(__dirname, '.env')
    : path.join(__dirname, '../.env');
require('dotenv').config({ path: envPath });

async function fixDB() {
    console.log('------------------------------------------------');
    console.log('🛠️ FIXING DATABASE SCHEMA...');
    console.log('------------------------------------------------');

    const connectionString = process.env.DATABASE_URL;

    if (!connectionString) {
        console.error('❌ Error: DATABASE_URL is not defined.');
        process.exit(1);
    }

    const pool = new Pool({
        connectionString: connectionString,
        ssl: { rejectUnauthorized: false }
    });

    const client = await pool.connect();

    try {
        console.log('⚡ Connected to database.');

        // 1. Create Customers Table
        console.log('1️⃣ Checking Customers Table...');
        await client.query(`
            CREATE TABLE IF NOT EXISTS customers (
              id SERIAL PRIMARY KEY,
              name VARCHAR(255) NOT NULL,
              phone VARCHAR(50),
              email VARCHAR(255),
              address TEXT,
              total_orders INTEGER DEFAULT 0,
              total_spent NUMERIC(15, 2) DEFAULT 0,
              total_due NUMERIC(15, 2) DEFAULT 0,
              last_purchase_date TIMESTAMP,
              created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );
        `);

        // 2. Create Sales Table (if not exists)
        console.log('2️⃣ Checking Sales Table...');
        await client.query(`
            CREATE TABLE IF NOT EXISTS sales (
              id SERIAL PRIMARY KEY,
              invoice_number VARCHAR(100) UNIQUE NOT NULL,
              customer_id INTEGER REFERENCES customers(id) ON DELETE SET NULL,
              subtotal NUMERIC(15, 2) DEFAULT 0,
              discount NUMERIC(15, 2) DEFAULT 0,
              tax NUMERIC(15, 2) DEFAULT 0,
              card_fee NUMERIC(15, 2) DEFAULT 0,
              total_amount NUMERIC(15, 2) DEFAULT 0,
              paid_amount NUMERIC(15, 2) DEFAULT 0,
              due_amount NUMERIC(15, 2) DEFAULT 0,
              change_amount NUMERIC(15, 2) DEFAULT 0,
              payment_method VARCHAR(50),
              status VARCHAR(20) DEFAULT 'completed',
              due_date DATE,
              profit NUMERIC(15, 2) DEFAULT 0,
              created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );
        `);

        // 3. Create Sale Items Table
        console.log('3️⃣ Checking Sale Items Table...');
        await client.query(`
            CREATE TABLE IF NOT EXISTS sale_items (
              id SERIAL PRIMARY KEY,
              sale_id INTEGER REFERENCES sales(id) ON DELETE CASCADE,
              product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
              name VARCHAR(255) NOT NULL,
              quantity INTEGER NOT NULL,
              price NUMERIC(15, 2) NOT NULL,
              cost NUMERIC(15, 2) DEFAULT 0,
              discount NUMERIC(15, 2) DEFAULT 0,
              created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );
        `);

        // 4. Update Shop Settings Columns (Birthday, etc.)
        console.log('4️⃣ Updating Shop Settings Columns...');

        // Check if columns exist
        const addColumnIfNotExists = async (table, column, type) => {
            try {
                await client.query(`ALTER TABLE ${table} ADD COLUMN ${column} ${type}`);
                console.log(`   ✅ Added ${column} to ${table}`);
            } catch (err) {
                if (err.code === '42701') { // Duplicate column
                    console.log(`   ℹ️ Column ${column} already exists in ${table}`);
                } else {
                    console.error(`   ❌ Failed to add ${column}:`, err.message);
                }
            }
        };

        await addColumnIfNotExists('shop_settings', 'birthday_email_subject', 'TEXT DEFAULT \'Happy Birthday!\'');
        await addColumnIfNotExists('shop_settings', 'birthday_email_template', 'TEXT DEFAULT \'Wishing you a wonderful birthday!\'');
        await addColumnIfNotExists('shop_settings', 'birthday_email_enabled', 'BOOLEAN DEFAULT FALSE');
        await addColumnIfNotExists('shop_settings', 'birthday_discount_value', 'NUMERIC(5, 2) DEFAULT 0');
        await addColumnIfNotExists('shop_settings', 'low_stock_threshold', 'INTEGER DEFAULT 10');

        // 5. Update Customers Table (Birthday)
        console.log('5️⃣ Updating Customers Table...');
        await addColumnIfNotExists('customers', 'birthday', 'DATE');

        // 6. Create OTP Codes Table (for Password Reset)
        console.log('6️⃣ Checking OTP Codes Table...');
        await client.query(`
            CREATE TABLE IF NOT EXISTS otp_codes (
                id SERIAL PRIMARY KEY,
                email VARCHAR(255) NOT NULL,
                code VARCHAR(6) NOT NULL,
                expires_at TIMESTAMP NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );
        `);
        await client.query(`CREATE INDEX IF NOT EXISTS idx_otp_email ON otp_codes(email);`);

        console.log('✅ Database Fixes Completed Successfully!');

    } catch (err) {
        console.error('❌ Fix failed:', err);
    } finally {
        client.release();
        await pool.end();
    }
}

fixDB();
