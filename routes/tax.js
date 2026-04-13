const express = require('express');
const router = express.Router();
const pool = require('../db');
const { verifyToken, isAdmin } = require('../middleware/authMiddleware');

router.use(verifyToken, isAdmin);

/**
 * GET /api/tax/summary
 * Returns total output tax (sales), total input tax (purchases), and net payable.
 */
router.get('/summary', async (req, res) => {
    try {
        const { from_date, to_date } = req.query;
        let params = [];
        let dateCondition = "";

        if (from_date && to_date) {
            dateCondition = " AND created_at BETWEEN ? AND ?";
            params = [from_date, to_date];
        }

        // 1. Total Output Tax (Sales)
        const [salesRes] = await pool.query(
            `SELECT SUM(tax) as total_output_tax FROM sales WHERE status = 'completed'` + dateCondition,
            params
        );
        const totalOutputTax = parseFloat(salesRes[0]?.total_output_tax || 0);

        // 2. Total Input Tax (Purchases)
        // Note: For purchases, we check supplier_bills. created_at or bill_date? 
        // User requirements: "SUPPLIER BILL EKE TAX... PENNANNA ONA"
        const [purchasesRes] = await pool.query(
            `SELECT SUM(tax_amount) as total_input_tax FROM supplier_bills WHERE status IN ('paid', 'partial')` +
            (dateCondition ? dateCondition.replace('created_at', 'bill_date') : ""),
            params
        );
        const totalInputTax = parseFloat(purchasesRes[0]?.total_input_tax || 0);

        const netPayable = totalOutputTax - totalInputTax;

        res.json({
            success: true,
            data: {
                totalOutputTax,
                totalInputTax,
                netPayable,
                period: { from_date, to_date }
            }
        });
    } catch (err) {
        console.error("Tax Summary Error:", err);
        res.status(500).json({ success: false, error: err.message });
    }
});

/**
 * GET /api/tax/settlements
 * List of tax payments to the government
 */
router.get('/settlements', async (req, res) => {
    try {
        const [rows] = await pool.query('SELECT * FROM tax_settlements ORDER BY payment_date DESC');
        res.json({ success: true, data: rows });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

/**
 * POST /api/tax/settlements
 * Record a new tax payment
 */
router.post('/settlements', async (req, res) => {
    try {
        const { amount, period_start, period_end, payment_date, notes } = req.body;

        const [result] = await pool.query(
            `INSERT INTO tax_settlements (amount, period_start, period_end, payment_date, notes)
             VALUES (?, ?, ?, ?, ?)`,
            [amount, period_start, period_end, payment_date, notes]
        );

        res.json({ success: true, message: "Tax settlement recorded", settlementId: result.insertId });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

module.exports = router;
