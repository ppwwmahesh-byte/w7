const express = require("express");
const multer = require("multer");
const pool = require("./db");

const router = express.Router();

// memory storage (logo file -> base64)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
});

// ensure row id=1 exists (PostgreSQL compatible)
async function ensureRow() {
  await pool.query(`
    INSERT INTO shop_settings (id, updated_at)
    VALUES (1, NOW())
    ON CONFLICT (id) DO NOTHING
  `);
}

// GET current settings
router.get("/", async (req, res) => {
  try {
    await ensureRow();
    const r = await pool.query(`SELECT * FROM shop_settings WHERE id=1`);
    res.json({ success: true, data: r[0][0] });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// SAVE settings (supports JSON OR multipart/form-data)
router.post("/", upload.single("businessLogo"), async (req, res) => {
  try {
    await ensureRow();

    // ✅ If multipart, values come from req.body as strings
    // ✅ If JSON, values come from req.body normally
    const body = req.body || {};

    // Debug (ඔයාට terminal එකේ එනවා)
    console.log("SHOP SETTINGS BODY:", body);
    console.log("SHOP SETTINGS FILE:", req.file ? req.file.originalname : null);

    const name = body.name ?? body.shopName ?? "";
    const phone = body.phone ?? body.phoneNumber ?? "";
    const email = body.email ?? body.emailAddress ?? "";
    const address = body.address ?? "";
    const adminPrivateEmail = body.admin_private_email ?? body.adminPrivateEmail ?? "";
    const taxRate = Number(body.tax_rate ?? body.taxRate ?? 0);
    const defaultDiscount = Number(body.default_discount ?? body.defaultDiscount ?? 0);
    const birthdaySubject = body.birthday_email_subject ?? "";
    const birthdayTemplate = body.birthday_email_template ?? "";
    const birthdayEnabled = (body.birthday_email_enabled === true || body.birthday_email_enabled === 'true') ? 1 : 0;

    let businessLogoDataUrl =
      body.business_logo_data_url ??
      body.businessLogoDataUrl ??
      null;

    // if file uploaded, convert to base64 data url
    if (req.file) {
      const mime = req.file.mimetype;
      const base64 = req.file.buffer.toString("base64");
      businessLogoDataUrl = `data:${mime};base64,${base64}`;
    }

    // ✅ PostgreSQL compatible UPDATE (? placeholders -> converted to $1,$2,... by db.js wrapper)
    const q = `
      UPDATE shop_settings
      SET
        name = ?,
        phone = ?,
        email = ?,
        address = ?,
        business_logo_data_url = ?,
        admin_private_email = ?,
        tax_rate = ?,
        default_discount = ?,
        birthday_email_subject = ?,
        birthday_email_template = ?,
        birthday_email_enabled = ?,
        updated_at = NOW()
      WHERE id = 1
    `;

    const values = [
      name,
      phone,
      email,
      address,
      businessLogoDataUrl,
      adminPrivateEmail,
      taxRate,
      defaultDiscount,
      birthdaySubject,
      birthdayTemplate,
      birthdayEnabled
    ];

    await pool.query(q, values);

    // Fetch the updated row to return it
    const updated = await pool.query(`SELECT * FROM shop_settings WHERE id=1`);
    res.json({ success: true, message: "Settings saved", data: updated[0][0] });
  } catch (err) {
    console.error("SAVE SETTINGS ERROR:", err);
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
