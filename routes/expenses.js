const express = require('express');
const router = express.Router();
const pool = require('../db');

// GET /api/expenses - List expenses
router.get('/', async (req, res) => {
    try {
        const { status, startDate, endDate } = req.query;
        let query = `SELECT * FROM expenses`;
        const params = [];
        const whereClauses = [];

        if (status) {
            params.push(status);
            whereClauses.push(`status = $${params.length}`);
        }

        if (startDate && endDate) {
            params.push(startDate, endDate);
            whereClauses.push(`date >= $${params.length - 1} AND date <= $${params.length}`);
        }

        if (whereClauses.length > 0) {
            query += ` WHERE ` + whereClauses.join(' AND ');
        }

        query += ` ORDER BY created_at DESC`;

        const result = await pool.query(query, params);
        res.json({ success: true, data: result[0] });
    } catch (err) {
        console.error('Error fetching expenses:', err);
        res.status(500).json({ success: false, error: err.message });
    }
});

// POST /api/expenses - Add new expense
router.post('/', async (req, res) => {
    try {
        const { description, amount, category, is_paid, payment_method, due_date, reference_no } = req.body;

        const status = is_paid ? 'paid' : 'pending';
        const finalMethod = is_paid ? payment_method : null;
        const finalDueDate = is_paid ? null : due_date;

        const query = `
            INSERT INTO expenses (description, amount, category, is_paid, payment_method, due_date, reference_no, status)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            
        `;
        const values = [description, amount, category, is_paid || false, finalMethod, finalDueDate, reference_no, status];

        const result = await pool.query(query, values);
        res.json({ success: true, data: result[0][0] });
    } catch (err) {
        console.error('Error adding expense:', err);
        res.status(500).json({ success: false, error: err.message });
    }
});

// POST /api/expenses/pay/:id - Mark as paid
router.post('/pay/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const { payment_method, reference_no } = req.body;

        const query = `
            UPDATE expenses
            SET is_paid = true, status = 'paid', payment_method = ?, reference_no = ?, due_date = NULL, updated_at = NOW()
            WHERE id = ?
            
        `;
        const result = await pool.query(query, [payment_method, reference_no, id]);

        if (result[0].length === 0) {
            return res.status(404).json({ success: false, message: 'Expense not found' });
        }

        res.json({ success: true, data: result[0][0] });
    } catch (err) {
        console.error('Error paying expense:', err);
        res.status(500).json({ success: false, error: err.message });
    }
});

module.exports = router;
