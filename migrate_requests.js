const pool = require('./db');

async function migrate() {
    const client = await pool.getConnection();
    try {
        await client.query(`
      CREATE TABLE IF NOT EXISTS product_change_requests (
        id INT AUTO_INCREMENT PRIMARY KEY,
        product_id INT NOT NULL,
        requested_by INT,
        request_type VARCHAR(50) NOT NULL,
        reason TEXT,
        qty_to_remove INT,
        new_quantity INT,
        stock_to_remove INT,
        specific_barcodes JSON,
        status VARCHAR(20) DEFAULT 'PENDING',
        admin_comment TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
        FOREIGN KEY (requested_by) REFERENCES users(id) ON DELETE SET NULL
      );
    `);
        console.log("Migration successful: created product_change_requests table.");
    } catch (error) {
        console.error("Migration failed:", error);
    } finally {
        client.release();
        process.exit();
    }
}

migrate();
