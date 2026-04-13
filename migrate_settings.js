const pool = require("./db");

async function migrate() {
    try {
        console.log("Adding missing columns to shop_settings...");

        await pool.query(`
      ALTER TABLE shop_settings 
      ADD COLUMN IF NOT EXISTS birthday_email_subject VARCHAR(255) DEFAULT 'Happy Birthday!',
      ADD COLUMN IF NOT EXISTS birthday_email_template TEXT,
      ADD COLUMN IF NOT EXISTS birthday_email_enabled BOOLEAN DEFAULT FALSE
    `);

        console.log("Migration successful!");
        process.exit(0);
    } catch (err) {
        console.error("Migration failed:", err);
        process.exit(1);
    }
}

migrate();
