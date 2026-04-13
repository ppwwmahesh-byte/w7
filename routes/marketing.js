const express = require('express');
const router = express.Router();
const pool = require('../db');
const nodemailer = require('nodemailer');

// Helper to get transporter (reusing logic from auth.js if possible, or recreating)
// Ideally we should export transporter from auth.js, but for now I'll recreate it 
// reading from process.env to avoid circular dependencies or refactoring.
const createTransporter = () => {
    return nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: process.env.SMTP_PORT,
        secure: false, // true for 465, false for other ports
        auth: {
            user: process.env.SMTP_USER,
            pass: process.env.SMTP_PASS,
        },
    });
};

// GET /api/marketing/customer-emails
// Get count of valid emails and list them (optional)
router.get('/customer-emails', async (req, res) => {
    try {
        const result = await pool.query("SELECT email FROM customers WHERE email IS NOT NULL AND email != ''");
        res.json({
            count: result.length,
            emails: result[0].map(r => r.email)
        });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: "Failed to fetch emails" });
    }
});

// POST /api/marketing/send-promotion
router.post('/send-promotion', async (req, res) => {
    try {
        const { subject, message, testEmail, customerIds, image } = req.body;

        if (!subject || !message) {
            return res.status(400).json({ error: "Subject and message are required" });
        }

        const transporter = createTransporter();

        // 0. Fetch Shop Name & Logo
        const settingsRes = await pool.query("SELECT name, business_logo_data_url FROM shop_settings LIMIT 1");

        let shopName = process.env.SMTP_FROM_NAME || "MobileHub";
        let shopLogo = null;

        if (settingsRes.length > 0) {
            if (settingsRes[0][0].name) shopName = settingsRes[0][0].name;
            if (settingsRes[0][0].business_logo_data_url) shopLogo = settingsRes[0][0].business_logo_data_url;
        }

        const fromAddress = `"${shopName}" <${process.env.SMTP_USER}>`;

        // 1. Construct HTML content
        let htmlContent = `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #eee; border-radius: 8px; background-color: #ffffff;">
                
                <!-- Business Logo (Auto Attached) -->
                ${shopLogo ? `<div style="text-align: center; margin-bottom: 20px;"><img src="${shopLogo}" style="max-height: 80px; width: auto;" alt="${shopName}" /></div>` : ''}
                
                <h2 style="color: #333; text-align: center; margin-top: 0;">${shopName}</h2>
                <hr style="border: 0; border-top: 1px solid #eee; margin: 20px 0;" />
                
                <!-- Optional Promo Image -->
                ${image ? `<img src="${image}" style="width: 100%; max-width: 100%; height: auto; border-radius: 4px; margin-bottom: 20px;" alt="Promotion Image" />` : ''}
                
                <div style="color: #555; line-height: 1.6; font-size: 16px;">
                    ${message.replace(/\n/g, '<br>')}
                </div>
                
                <hr style="border: 0; border-top: 1px solid #eee; margin: 20px 0;" />
                <p style="font-size: 12px; color: #999; text-align: center;">
                    You received this email because you are a valued customer of ${shopName}.
                </p>
            </div>
        `;

        // 2. If Test Mode
        if (testEmail) {
            await transporter.sendMail({
                from: fromAddress,
                to: testEmail,
                subject: subject,
                html: htmlContent
            });
            return res.json({ success: true, message: `Test email sent as "${shopName}"` });
        }

        // 3. Fetch Selected or All Emails
        let query = "SELECT email FROM customers WHERE email IS NOT NULL AND email != ''";
        let params = [];

        if (customerIds && Array.isArray(customerIds) && customerIds.length > 0) {
            query += " AND id = ANY(?)";
            params.push(customerIds);
        }

        const result = await pool.query(query, params);
        const emails = result[0].map(r => r.email);

        if (emails.length === 0) {
            return res.status(400).json({ error: "No valid email addresses found for the selected audience." });
        }

        // 4. Send Emails in Batches (to avoid SMTP limits)
        const BATCH_SIZE = 50; // Safe limit for BCC per email
        const pause = (ms) => new Promise(resolve => setTimeout(resolve, ms));

        let sentCount = 0;

        for (let i = 0; i < emails.length; i += BATCH_SIZE) {
            const batch = emails.slice(i, i + BATCH_SIZE);

            try {
                await transporter.sendMail({
                    from: fromAddress,
                    bcc: batch,
                    subject: subject,
                    html: htmlContent
                });
                sentCount += batch.length;

                // Small pause between batches to be nice to the server (1 second)
                if (i + BATCH_SIZE < emails.length) await pause(1000);

            } catch (batchErr) {
                console.error(`Failed to send batch ${i / BATCH_SIZE + 1}:`, batchErr);
                // Continue to next batch even if one fails
            }
        }

        res.json({ success: true, count: sentCount, message: `Promotion sent to ${sentCount} customers from "${shopName}"` });

    } catch (err) {
        console.error("Marketing Email Error:", err);
        res.status(500).json({ error: "Failed to send promotion emails: " + err.message });
    }
});

// POST /api/marketing/test-birthday-wish
router.post('/test-birthday-wish', async (req, res) => {
    try {
        const { subject, template, testEmail } = req.body;

        if (!subject || !template || !testEmail) {
            return res.status(400).json({ error: "Subject, template, and test email are required" });
        }

        const transporter = createTransporter();

        // Fetch Shop Info (Logo/Name)
        const settingsRes = await pool.query("SELECT name, business_logo_data_url FROM shop_settings LIMIT 1");

        let shopName = process.env.SMTP_FROM_NAME || "MobileHub";
        let shopLogo = null;

        if (settingsRes.length > 0) {
            if (settingsRes[0][0].name) shopName = settingsRes[0][0].name;
            if (settingsRes[0][0].business_logo_data_url) shopLogo = settingsRes[0][0].business_logo_data_url;
        }

        const fromAddress = `"${shopName}" <${process.env.SMTP_USER}>`;

        // Personalize with Dummy Data
        const personalizedMessage = template
            .replace(/{name}/g, "Test Customer")
            .replace(/{shop_name}/g, shopName);

        const personalizedSubject = subject.replace(/{shop_name}/g, shopName);

        const htmlContent = `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #ffd700; border-radius: 8px; background-color: #fffcf5;">
                <!-- Logo -->
                ${shopLogo ? `<div style="text-align: center; margin-bottom: 20px;"><img src="${shopLogo}" style="max-height: 80px; width: auto;" alt="${shopName}" /></div>` : ''}
                
                <h2 style="color: #d4af37; text-align: center; margin-top: 0;">${personalizedSubject}</h2>
                
                <div style="color: #555; line-height: 1.6; font-size: 16px; white-space: pre-wrap;">
                    ${personalizedMessage}
                </div>
                
                <hr style="border: 0; border-top: 1px solid #eee; margin: 20px 0;" />
                <p style="font-size: 12px; color: #999; text-align: center;">
                    Sent with ❤️ from EasyPOS
                </p>
            </div>
        `;

        await transporter.sendMail({
            from: fromAddress,
            to: testEmail,
            subject: "[TEST] " + personalizedSubject,
            html: htmlContent
        });

        res.json({ success: true, message: "Test birthday email sent successfully!" });

    } catch (err) {
        console.error("Test Birthday Email Error:", err);
        res.status(500).json({ error: "Failed to send test email: " + err.message });
    }
});

module.exports = router;
