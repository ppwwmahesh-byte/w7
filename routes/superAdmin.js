const express = require('express');
const router = express.Router();
const pool = require('../db');
const bcrypt = require('bcryptjs');
const { verifyToken } = require('../middleware/authMiddleware');

// Middleware to ensure user is super_admin
const isSuperAdmin = async (req, res, next) => {
    try {
        if (req.user.role !== 'super_admin') {
            return res.status(403).json({ error: 'Access denied. Super Admin only.' });
        }
        next();
    } catch (err) {
        res.status(500).json({ error: 'Server error checking role' });
    }
};

// 1. Reset Owner Password
router.post('/reset-owner-password', verifyToken, isSuperAdmin, async (req, res) => {
    try {
        const { newPassword } = req.body;
        if (!newPassword) return res.status(400).json({ error: 'New password required' });

        const hashedPassword = await bcrypt.hash(newPassword, 10);

        // Update password for 'owner' role users
        // Assuming strict one owner, or reset all owners. 
        // Better: Reset user with username 'owner' or role 'owner'
        // Strategy: Reset ANY user with role='owner'.

        const result = await pool.query(
            "UPDATE users SET password = ? WHERE role = 'owner' ",
            [hashedPassword]
        );

        if (result.length === 0) {
            return res.status(404).json({ error: 'No owner account found to reset' });
        }

        res.json({ success: true, message: `Password reset for ${result.length} owner account(s)` });

    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Server error' });
    }
});

// 2. Factory Reset (Wipe Data)
router.post('/factory-reset', verifyToken, isSuperAdmin, async (req, res) => {
    const client = await pool.connect();
    try {
        const { confirmation } = req.body;
        if (confirmation !== 'mahesh') {
            return res.status(400).json({ error: "Invalid confirmation code. Type 'mahesh' to confirm." });
        }

        await client.query('BEGIN');

        // Truncate tables (Cascading where necessary)
        // Order matters due to foreign keys if CASCADE is not everywhere
        const tablesToTruncate = [
            'barcodes',
            'sale_items',
            'sales',
            'supplier_bill_items',
            'supplier_bills',
            'bill_payments',
            'product_change_requests',
            'product_stock_history',
            'products',
            'categories',
            'brands',
            'suppliers',
            'customers',
            'expenses',
            'cash_flows',
            'orders', // If exists
            'cart_items', // If exists
            'notification_reads',
            'notifications',
            'shop_settings' // Also wipe shop settings
        ];

        // Safe truncate logic
        for (const table of tablesToTruncate) {
            // Check if table exists before truncating to avoid errors
            const check = await client.query("SELECT to_regclass(?)", [`public.${table}`]);
            if (check[0][0].to_regclass) {
                await client.query(`TRUNCATE TABLE ${table} CASCADE`);
            }
        }

        // Delete ALL users EXCEPT super_admin only
        // This includes owner and all other accounts
        await client.query(`
            DELETE FROM users 
            WHERE role != 'super_admin'
        `);

        await client.query('COMMIT');
        res.json({ success: true, message: 'Factory reset complete. All business data wiped.' });

    } catch (err) {
        await client.query('ROLLBACK');
        console.error('Factory reset failed:', err);
        res.status(500).json({ error: 'Factory reset failed: ' + err.message });
    } finally {
        client.release();
    }
});

// 3. Bill Settings (Get)
router.get('/bill-settings', verifyToken, async (req, res) => {
    try {
        // Fetch from shop_settings. Assuming single row.
        const result = await pool.query('SELECT bill_config FROM shop_settings LIMIT 1');
        if (result[0].length > 0) {
            res.json(result[0][0].bill_config || {});
        } else {
            res.json({});
        }
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Server error' });
    }
});

// 3. Bill Settings (Update)
router.post('/bill-settings', verifyToken, isSuperAdmin, async (req, res) => {
    try {
        const config = req.body; // { showLogo, showAddress, footerMessage, etc. }

        // Ensure shop_settings row exists
        const check = await pool.query('SELECT id FROM shop_settings LIMIT 1');
        if (check[0].length === 0) {
            await pool.query('INSERT INTO shop_settings (bill_config) VALUES (?)', [config]);
        } else {
            await pool.query('UPDATE shop_settings SET bill_config = ?', [config]);
        }

        res.json({ success: true, message: 'Bill settings updated' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Server error' });
    }
});

module.exports = router;
