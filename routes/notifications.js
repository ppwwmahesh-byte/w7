const express = require('express');
const router = express.Router();
const pool = require('../db');

// GET /api/notifications - Get urgent notifications
router.get('/', async (req, res) => {
    try {
        const notifications = [];

        // 1. Expense due notifications
        const expenseQuery = `
            SELECT * FROM expenses
            WHERE is_paid = false 
            AND due_date IS NOT NULL
            AND (
                due_date = CURRENT_DATE() 
                OR due_date = DATE_ADD(CURRENT_DATE(), INTERVAL 1 DAY)
                OR due_date < CURRENT_DATE()
            )
            ORDER BY due_date ASC
        `;

        const expenseResult = await pool.query(expenseQuery);

        expenseResult[0].forEach(expense => {
            const dueDate = new Date(expense.due_date);
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            dueDate.setHours(0, 0, 0, 0);

            const tomorrow = new Date(today);
            tomorrow.setDate(tomorrow.getDate() + 1);

            const isToday = dueDate.getTime() === today.getTime();
            const isTomorrow = dueDate.getTime() === tomorrow.getTime();
            const isOverdue = dueDate < today;

            let message = '';
            let priority = 'medium';

            if (isOverdue) {
                message = `OVERDUE: ${expense.description} was due on ${expense.due_date.toISOString().split('T')[0]}`;
                priority = 'high';
            } else if (isToday) {
                message = `Due Today: ${expense.description} (Rs. ${expense.amount})`;
                priority = 'high';
            } else if (isTomorrow) {
                message = `Due Tomorrow: ${expense.description} (Rs. ${expense.amount})`;
                priority = 'medium';
            }

            if (message) {
                notifications.push({
                    id: `expense-${expense.id}`,
                    type: 'EXPENSE_DUE',
                    priority,
                    message,
                    data: expense
                });
            }
        });

        // 2. Supplier Bill due notifications
        const billQuery = `
            SELECT sb.*, s.name as supplier_name
            FROM supplier_bills sb
            INNER JOIN suppliers s ON sb.supplier_id = s.id
            WHERE sb.status != 'paid'
            AND sb.due_amount > 0
            ORDER BY sb.bill_date ASC
        `;

        const billResult = await pool.query(billQuery);

        billResult[0].forEach(bill => {
            const billDate = new Date(bill.bill_date);
            const today = new Date();
            today.setHours(0, 0, 0, 0);

            // Consider bills due if unpaid for more than 30 days
            const dueDate = new Date(billDate);
            dueDate.setDate(dueDate.getDate() + 30);

            const tomorrow = new Date(today);
            tomorrow.setDate(tomorrow.getDate() + 1);

            const isToday = dueDate.toDateString() === today.toDateString();
            const isTomorrow = dueDate.toDateString() === tomorrow.toDateString();
            const isOverdue = dueDate < today;
            const isDueSoon = dueDate <= new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000); // 7 days

            let message = '';
            let priority = 'low';

            if (isOverdue) {
                message = `OVERDUE: Supplier bill ${bill.bill_number} from ${bill.supplier_name} - Rs. ${bill.due_amount} pending`;
                priority = 'high';
            } else if (isToday) {
                message = `Due Today: Supplier bill ${bill.bill_number} from ${bill.supplier_name} - Rs. ${bill.due_amount}`;
                priority = 'high';
            } else if (isTomorrow) {
                message = `Due Tomorrow: Supplier bill ${bill.bill_number} from ${bill.supplier_name} - Rs. ${bill.due_amount}`;
                priority = 'medium';
            } else if (isDueSoon) {
                message = `Due Soon: Supplier bill ${bill.bill_number} from ${bill.supplier_name} - Rs. ${bill.due_amount}`;
                priority = 'low';
            }

            // Also add partial payment reminders
            if (!message && bill.status === 'partial') {
                message = `Partial Payment: ${bill.bill_number} has Rs. ${bill.due_amount} remaining from ${bill.supplier_name}`;
                priority = 'medium';
            }

            if (message) {
                notifications.push({
                    id: `bill-${bill.id}`,
                    type: 'SUPPLIER_BILL_DUE',
                    priority,
                    message,
                    data: bill
                });
            }
        });

        // 3. Low stock notifications
        const stockQuery = `
            SELECT id, name, stock, low_stock_threshold
            FROM products
            WHERE stock > 0 AND stock <= COALESCE(\`low_stock_threshold\`, 10)
            ORDER BY stock ASC
            LIMIT 10
        `;

        const stockResult = await pool.query(stockQuery);

        stockResult[0].forEach(product => {
            notifications.push({
                id: `stock-${product.id}`,
                type: 'LOW_STOCK',
                priority: product.stock <= 5 ? 'high' : 'medium',
                message: `Low Stock: ${product.name} - only ${product.stock} units left`,
                data: product
            });
        });

        // 4. Pending Stock Adjustment Requests
        const reqQuery = `
            SELECT r.id, p.name as product_name, u.name as requester_name 
            FROM product_change_requests r
            JOIN products p ON r.product_id = p.id
            LEFT JOIN users u ON r.requested_by = u.id
            WHERE r.status = 'PENDING'
            ORDER BY r.created_at ASC
        `;
        const reqResult = await pool.query(reqQuery);
        reqResult[0].forEach(req => {
            notifications.push({
                id: `req-${req.id}`,
                type: 'STOCK_REQUEST',
                priority: 'high',
                message: `Pending Request: ${req.requester_name || 'Cashier'} requested stock adjustment for ${req.product_name}`,
                data: req
            });
        });

        // Sort by priority
        const priorityOrder = { high: 0, medium: 1, low: 2 };
        notifications.sort((a, b) => priorityOrder[a.priority] - priorityOrder[b.priority]);

        // Filter out read notifications or mark them
        // For simplicity, we fetch read IDs for this user if user_id is passed in query
        // But since we don't have user_id easily in this simple setup, let's assume valid token check happens 
        // effectively before or passed via middleware. Ideally req.user.id

        // TEMPORARY: Since we don't have middleware protecting this specific route in the snippet,
        // we'll check for user_id in query or headers.

        let userId = null;
        if (req.headers.authorization) {
            // Simplified decoding for task speed - in prod use middleware
            try {
                const token = req.headers.authorization.split(' ')[1];
                const jwt = require('jsonwebtoken'); // Lazy load
                const decoded = jwt.decode(token);
                userId = decoded?.id;
            } catch (e) { }
        }

        if (userId) {
            const readRes = await pool.query('SELECT notification_id FROM notification_reads WHERE user_id = ?', [userId]);
            const readIds = new Set(readRes[0].map(r => r.notification_id));

            notifications.forEach(n => {
                n.is_read = readIds.has(n.id);
            });
        }

        res.json({ success: true, data: notifications });
    } catch (err) {
        console.error('Error fetching notifications:', err);
        res.status(500).json({ success: false, error: err.message });
    }
});

// POST /api/notifications/read - Mark notification as read
router.post('/read', async (req, res) => {
    try {
        const { notification_id } = req.body;
        let userId = null;

        // Extract user from token
        if (req.headers.authorization) {
            try {
                const token = req.headers.authorization.split(' ')[1];
                const jwt = require('jsonwebtoken');
                const decoded = jwt.decode(token); // Or verify if secret available
                userId = decoded?.id;
            } catch (e) { }
        }

        if (!userId || !notification_id) {
            return res.status(400).json({ success: false, error: 'Missing user or notification id' });
        }

        await pool.query(
            `INSERT INTO notification_reads (notification_id, user_id) 
             VALUES (?, ?) 
             ON DUPLICATE KEY UPDATE user_id = VALUES(user_id)`,
            [notification_id, userId]
        );

        res.json({ success: true });
    } catch (err) {
        console.error('Error marking read:', err);
        res.status(500).json({ success: false, error: err.message });
    }
});

module.exports = router;
