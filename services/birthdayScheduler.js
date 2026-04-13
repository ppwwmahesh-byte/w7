const pool = require('../db');
const nodemailer = require('nodemailer');

const createTransporter = () => {
    return nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: process.env.SMTP_PORT,
        secure: false,
        auth: {
            user: process.env.SMTP_USER,
            pass: process.env.SMTP_PASS,
        },
    });
};

const checkAndSendBirthdayEmails = async () => {
    try {
        console.log('[BirthdayScheduler] Checking for birthdays...');

        // 1. Get Today's Date Info
        const today = new Date();
        const currentMonth = today.getMonth() + 1; // 1-12
        const currentDay = today.getDate(); // 1-31
        const currentYear = today.getFullYear();

        // 2. Fetch Customers having birthday today AND haven't received wish this year
        // We use coalesce(last_birthday_wish_year, 0) to handle nulls
        const query = `
            SELECT id, name, email, birthday 
            FROM customers 
            WHERE 
                email IS NOT NULL AND email != ''
                AND EXTRACT(MONTH FROM birthday) = ? 
                AND EXTRACT(DAY FROM birthday) = ?
                AND (last_birthday_wish_year IS NULL OR last_birthday_wish_year < ?)
        `;

        const [customers] = await pool.query(query, [currentMonth, currentDay, currentYear]);

        if (customers.length === 0) {
            console.log('[BirthdayScheduler] No birthdays found to process today.');
            return;
        }

        console.log(`[BirthdayScheduler] Found ${customers.length} birthdays to celebrate!`);

        // 3. Fetch Template & Shop Settings
        const [settingsRes] = await pool.query("SELECT name, business_logo_data_url, birthday_email_subject, birthday_email_template, birthday_email_enabled FROM shop_settings LIMIT 1");

        let shopName = "MobileHub";
        let shopLogo = null;
        let subject = "Happy Birthday from {shop_name}! 🎉";
        let template = "Dear {name},\n\nHappy Birthday! Have a great day.\n\nBest,\n{shop_name}";
        let isEnabled = false;

        if (settingsRes && settingsRes.length > 0) {
            const s = settingsRes[0];
            if (s.name) shopName = s.name;
            if (s.business_logo_data_url) shopLogo = s.business_logo_data_url;
            if (s.birthday_email_subject) subject = s.birthday_email_subject;
            if (s.birthday_email_template) template = s.birthday_email_template;

            isEnabled = s.birthday_email_enabled === true;
        }

        if (!isEnabled) {
            console.log('[BirthdayScheduler] Birthday emails are disabled in settings.');
            return;
        }

        subject = subject.replace(/{shop_name}/g, shopName);

        const transporter = createTransporter();
        const fromAddress = `"${shopName}" <${process.env.SMTP_USER}>`;

        // 4. Send Emails Loop
        for (const customer of customers) {
            try {
                // Personalize content
                const personalizedMessage = template
                    .replace(/{name}/g, customer.name)
                    .replace(/{shop_name}/g, shopName);

                // Construct HTML
                const htmlContent = `
                    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #ffd700; border-radius: 8px; background-color: #fffcf5;">
                        <!-- Logo -->
                        ${shopLogo ? `<div style="text-align: center; margin-bottom: 20px;"><img src="${shopLogo}" style="max-height: 80px; width: auto;" alt="${shopName}" /></div>` : ''}
                        
                        <h2 style="color: #d4af37; text-align: center; margin-top: 0;">${subject}</h2>
                        
                        <div style="color: #555; line-height: 1.6; font-size: 16px; white-space: pre-wrap;">
                            ${personalizedMessage}
                        </div>
                        
                        <hr style="border: 0; border-top: 1px solid #eee; margin: 20px 0;" />
                        <p style="font-size: 12px; color: #999; text-align: center;">
                            Sent with ❤️ from EasyPOS
                        </p>
                    </div>
                `;

                // Send
                await transporter.sendMail({
                    from: fromAddress,
                    to: customer.email,
                    subject: subject,
                    html: htmlContent
                });

                // Update DB to mark as sent for this year
                await pool.query(
                    "UPDATE customers SET last_birthday_wish_year = ? WHERE id = ?",
                    [currentYear, customer.id]
                );

                console.log(`[BirthdayScheduler] Sent wish to ${customer.email} (ID: ${customer.id})`);

                // Polite pause
                await new Promise(r => setTimeout(r, 500));

            } catch (emailErr) {
                console.error(`[BirthdayScheduler] Failed to send to ${customer.email}:`, emailErr.message);
            }
        }

    } catch (err) {
        console.error('[BirthdayScheduler] Error:', err);
    }
};

// Start the scheduler
// Runs immediately on start, then every 24 hours (86400000 ms)
const startScheduler = () => {
    // Run after a short delay on startup (e.g. 10 sec) to not block boot
    setTimeout(checkAndSendBirthdayEmails, 10000);

    // Then interval
    setInterval(checkAndSendBirthdayEmails, 24 * 60 * 60 * 1000);
};

module.exports = { startScheduler };
