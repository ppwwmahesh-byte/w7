const pool = require("../db");

async function createTables() {
    try {
        console.log("Connecting to database...");

        // Wait for connection to be established
        await new Promise(r => setTimeout(r, 1000));

        // 1. Create Customers Table
        console.log("Creating 'customers' table...");
        await pool.query(`
      CREATE TABLE IF NOT EXISTS customers (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        phone VARCHAR(50) UNIQUE NOT NULL,
        email VARCHAR(255),
        address TEXT,
        total_orders INT DEFAULT 0,
        total_spent DECIMAL(12, 2) DEFAULT 0.00,
        total_due DECIMAL(12, 2) DEFAULT 0.00,
        last_purchase_date TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

        // 2. Create Sales Table
        console.log("Creating 'sales' table...");
        await pool.query(`
      CREATE TABLE IF NOT EXISTS sales (
        id SERIAL PRIMARY KEY,
        invoice_number VARCHAR(50) UNIQUE NOT NULL,
        customer_id INT REFERENCES customers(id) ON DELETE SET NULL,
        
        subtotal DECIMAL(12, 2) NOT NULL DEFAULT 0,
        discount DECIMAL(12, 2) NOT NULL DEFAULT 0,
        tax DECIMAL(12, 2) NOT NULL DEFAULT 0,
        card_fee DECIMAL(12, 2) NOT NULL DEFAULT 0,
        total_amount DECIMAL(12, 2) NOT NULL DEFAULT 0,
        
        paid_amount DECIMAL(12, 2) NOT NULL DEFAULT 0,
        due_amount DECIMAL(12, 2) NOT NULL DEFAULT 0,
        change_amount DECIMAL(12, 2) NOT NULL DEFAULT 0,
        
        payment_method VARCHAR(50) NOT NULL, -- 'cash', 'card', 'split', 'credit'
        status VARCHAR(20) DEFAULT 'completed', -- 'completed', 'pending'
        profit DECIMAL(12, 2) DEFAULT 0, 
        
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        due_date TIMESTAMP
      );
    `);

        // 3. Create Sale Items Table
        console.log("Creating 'sale_items' table...");
        await pool.query(`
      CREATE TABLE IF NOT EXISTS sale_items (
        id SERIAL PRIMARY KEY,
        sale_id INT REFERENCES sales(id) ON DELETE CASCADE,
        product_id INT REFERENCES products(id) ON DELETE SET NULL,
        
        name VARCHAR(255) NOT NULL, -- Store snapshot of name
        quantity INT NOT NULL,
        price DECIMAL(10, 2) NOT NULL, -- Selling Price at that time
        cost DECIMAL(10, 2) NOT NULL, -- Buying Price at that time
        discount DECIMAL(10, 2) DEFAULT 0
      );
    `);

        console.log("✅ Tables created successfully!");
        process.exit(0);
    } catch (err) {
        console.error("❌ Error creating tables:", err);
        process.exit(1);
    }
}

createTables();
