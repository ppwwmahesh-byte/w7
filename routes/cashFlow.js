const express = require('express');
const router = express.Router();
const pool = require('../db');

// GET /api/cash-flow/summary - Calculate Cash in Hand
router.get('/summary', async (req, res) => {
    try {
        // 1. Manual cash flows (Cash In/Out from Cash Management Modal)
        const manualFlowsRes = await pool.query(`
            SELECT 
                COALESCE(SUM(CASE WHEN type IN ('IN', 'income') THEN amount ELSE 0 END), 0) as total_in,
                COALESCE(SUM(CASE WHEN type IN ('OUT', 'expense') THEN amount ELSE 0 END), 0) as total_out
            FROM cash_flows
        `);

        // 2. Cash expenses (expenses paid in cash)
        const expensesRes = await pool.query(`
            SELECT COALESCE(SUM(amount), 0) as total_expenses
            FROM expenses
            WHERE is_paid = true AND payment_method = 'CASH'
        `);

        // 3. Supplier bill payments (cash only)
        const supplierPaymentsRes = await pool.query(`
            SELECT COALESCE(SUM(amount), 0) as total_supplier_cash
            FROM bill_payments
            WHERE payment_method = 'CASH'
        `);

        // 4. Sales payments (Card/Bank)
        const bankSalesRes = await pool.query(`
            SELECT COALESCE(SUM(paid_amount), 0) as total_bank_sales
            FROM sales
            WHERE payment_method IN ('card', 'bank')
        `);

        // 5. Card/Bank expenses
        const bankExpensesRes = await pool.query(`
            SELECT COALESCE(SUM(amount), 0) as total_bank_expenses
            FROM expenses
            WHERE is_paid = true AND payment_method IN ('CARD', 'CHEQUE')
        `);

        // 6. Card/Bank supplier payments
        const bankSupplierPaymentsRes = await pool.query(`
            SELECT COALESCE(SUM(amount), 0) as total_bank_supplier
            FROM bill_payments
            WHERE payment_method IN ('CARD', 'BANK', 'CHEQUES')
        `);

        const cashIn = parseFloat(manualFlowsRes[0][0].total_in);
        const cashOut = parseFloat(manualFlowsRes[0][0].total_out);
        const cashExpenses = parseFloat(expensesRes[0][0].total_expenses);
        const supplierCash = parseFloat(supplierPaymentsRes[0][0].total_supplier_cash);

        const bankSales = parseFloat(bankSalesRes[0][0].total_bank_sales);
        const bankExpenses = parseFloat(bankExpensesRes[0][0].total_bank_expenses);
        const bankSupplier = parseFloat(bankSupplierPaymentsRes[0][0].total_bank_supplier);

        // FORMULAS
        const cashInHand = cashIn - cashOut - cashExpenses - supplierCash;
        const bankBalance = bankSales - bankExpenses - bankSupplier;

        res.json({
            success: true,
            data: {
                cashInHand,
                bankBalance,
                breakdown: {
                    cashIn,
                    cashOut,
                    cashExpenses,
                    supplierCash,
                    bankSales,
                    bankExpenses,
                    bankSupplier
                }
            }
        });
    } catch (err) {
        console.error('Error fetching cash summary:', err);
        res.status(500).json({ success: false, error: err.message });
    }
});

// POST /api/cash-flow - Add Manual Cash Flow
router.post('/', async (req, res) => {
    try {
        const { type, amount, description, performed_by } = req.body; // type: 'IN' or 'OUT'

        const query = `
            INSERT INTO cash_flows (type, amount, description, performed_by)
            VALUES (?, ?, ?, ?)
            
        `;
        const result = await pool.query(query, [type, amount, description, performed_by || null]);

        res.json({ success: true, data: result[0][0] });
    } catch (err) {
        console.error('Error adding cash flow:', err);
        res.status(500).json({ success: false, error: err.message });
    }
});

module.exports = router;
