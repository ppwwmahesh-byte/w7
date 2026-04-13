const express = require('express');
const router = express.Router();
const pool = require('../db');
const { verifyToken, isAdmin } = require('../middleware/authMiddleware');

// Get all pending requests (Admin only)
router.get('/pending', verifyToken, isAdmin, async (req, res) => {
    try {
        const query = `
            SELECT r.*, p.name as product_name, u.name as requester_name 
            FROM product_change_requests r
            JOIN products p ON r.product_id = p.id
            LEFT JOIN users u ON r.requested_by = u.id
            WHERE r.status = 'PENDING'
            ORDER BY r.created_at DESC
        `;
        const result = await pool.query(query);
        res.json({ success: true, data: result[0] });
    } catch (err) {
        console.error(err);
        res.status(500).json({ success: false, error: 'Server error' });
    }
});

// Create a new request (Cashier)
router.post('/create', verifyToken, async (req, res) => {
    try {
        const { product_id, request_type, reason, qty_to_remove, specific_barcodes } = req.body;
        const requested_by = req.user.id;

        const query = `
            INSERT INTO product_change_requests 
            (product_id, request_type, requested_by, reason, qty_to_remove, specific_barcodes)
            VALUES (?, ?, ?, ?, ?, ?)
        `;

        const result = await pool.query(query, [
            product_id,
            request_type || 'STOCK_ADJUSTMENT',
            requested_by,
            reason,
            qty_to_remove || null,
            specific_barcodes ? JSON.stringify(specific_barcodes) : null
        ]);

        const newReq = await pool.query('SELECT * FROM product_change_requests WHERE id = ?', [result[0].insertId]);

        res.json({ success: true, request: newReq[0][0] });
    } catch (err) {
        console.error(err);
        res.status(500).json({ success: false, error: 'Server error' });
    }
});

// Approve Request (Admin only)
router.post('/approve/:id', verifyToken, isAdmin, async (req, res) => {
    let client;
    try {
        client = await pool.getConnection();
        await client.beginTransaction();

        const requestId = req.params.id;

        // Get request details
        const requestQuery = `SELECT * FROM product_change_requests WHERE id = ?`;
        const requestResult = await client.query(requestQuery, [requestId]);

        if (requestResult[0].length === 0) {
            await client.rollback();
            return res.status(404).json({ success: false, error: 'Request not found' });
        }

        const request = requestResult[0][0];

        if (request.status !== 'PENDING') {
            await client.rollback();
            return res.status(400).json({ success: false, error: 'Request already processed' });
        }

        // Get current stock
        const productRes = await client.query('SELECT stock FROM products WHERE id = ?', [request.product_id]);
        if (productRes[0].length === 0) {
            await client.rollback();
            return res.status(404).json({ success: false, error: 'Product no longer exists' });
        }
        const currentStock = productRes[0][0].stock;
        let stockToDeduct = 0;

        // Handle Barcodes
        let barcodes = [];
        try {
            if (typeof request.specific_barcodes === 'string') {
                barcodes = JSON.parse(request.specific_barcodes);
            } else if (Array.isArray(request.specific_barcodes)) {
                barcodes = request.specific_barcodes;
            }
        } catch (e) {
            console.error("Failed parsing specific_barcodes", e);
        }

        if (barcodes && barcodes.length > 0) {
            // Delete specific barcodes
            const placeholders = barcodes.map(() => '?').join(',');
            await client.query(`DELETE FROM barcodes WHERE product_id = ? AND code IN (${placeholders})`, [request.product_id, ...barcodes]);
            stockToDeduct = barcodes.length;
        } else if (request.qty_to_remove > 0) {
            stockToDeduct = request.qty_to_remove;
        }

        if (stockToDeduct > 0) {
            // Update product stock
            await client.query('UPDATE products SET stock = stock - ? WHERE id = ?', [stockToDeduct, request.product_id]);

            // Log history
            await client.query(`
                INSERT INTO product_stock_history 
                (product_id, change_type, quantity_change, previous_stock, new_stock, notes)
                VALUES (?, ?, ?, ?, ?, ?)
            `, [
                request.product_id,
                'ADJUSTMENT',
                -stockToDeduct,
                currentStock,
                currentStock - stockToDeduct,
                `Admin Approved Request #${request.id}: ${request.reason}`
            ]);
        }

        // Update request status
        await client.query(
            "UPDATE product_change_requests SET status = 'APPROVED', updated_at = CURRENT_TIMESTAMP WHERE id = ?",
            [requestId]
        );

        await client.commit();
        res.json({ success: true, message: 'Request approved and executed' });

    } catch (err) {
        if (client) await client.rollback();
        console.error(err);
        res.status(500).json({ success: false, error: err.message || 'Server error' });
    } finally {
        if (client) client.release();
    }
});

// Reject Request (Admin only)
router.post('/reject/:id', verifyToken, isAdmin, async (req, res) => {
    try {
        const requestId = req.params.id;
        const { admin_comment } = req.body;

        await pool.query(
            "UPDATE product_change_requests SET status = 'REJECTED', admin_comment = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
            [admin_comment, requestId]
        );

        res.json({ success: true, message: 'Request rejected' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ success: false, error: 'Server error' });
    }
});

module.exports = router;

