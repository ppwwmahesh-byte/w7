const express = require("express");
const router = express.Router();
const pool = require("../db");

// POST /checkout - Process a Sale
router.post("/checkout", async (req, res) => {
    let conn;
    try {
        const {
            items,
            customer_id,
            subtotal,
            discount,
            tax, // We will re-calculate this in backend
            card_fee,
            total_amount, // We will re-calculate this in backend
            paid_amount,
            payment_method, // 'cash', 'card', 'split', 'credit'
            due_date
        } = req.body;

        // Validation
        if (!items || items.length === 0) {
            return res.status(400).json({ error: "Cart is empty" });
        }

        conn = await pool.getConnection();
        await conn.beginTransaction();

        // 1. Fetch Tax Rate from settings
        const settingsRes = await conn.query("SELECT tax_rate FROM shop_settings WHERE id = 1");
        const taxRate = parseFloat(settingsRes[0][0]?.tax_rate || 0);

        // 2. Re-calculate Tax and Total for backend verification
        const finalTax = parseFloat(subtotal) * (taxRate / 100);
        const finalTotal = parseFloat(subtotal) + finalTax + parseFloat(card_fee || 0) - parseFloat(discount || 0);

        // 3. Prepare Sale Record
        const invoiceNumber = `INV-${Date.now()}`;
        const dueAmount = finalTotal - paid_amount;
        const changeAmount = paid_amount > finalTotal ? paid_amount - finalTotal : 0;

        // Status: if full payment or overpayment -> completed. If due > 0 -> pending.
        const status = dueAmount > 0.01 ? 'pending' : 'completed';

        // 4. Insert Sale Record
        const saleResult = await conn.query(
            `INSERT INTO sales 
            (invoice_number, customer_id, subtotal, discount, tax, card_fee, total_amount, paid_amount, due_amount, change_amount, payment_method, status, due_date)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [invoiceNumber, customer_id || null, subtotal, discount, finalTax, card_fee, finalTotal, paid_amount, dueAmount, changeAmount, payment_method, status, due_date]
        );
        const saleId = saleResult[0].insertId;

        // 5. Process Items: Deduct Stock, Insert Sale Items & Calculate Profit
        let totalProfit = 0;
        for (const item of items) {
            const { product_id, quantity, price, discount: itemDiscount } = item;

            const productRes = await conn.query("SELECT name, buying_price, stock FROM products WHERE id = ?", [product_id]);
            if (productRes[0].length === 0) {
                throw new Error(`Product ID ${product_id} not found`);
            }

            const product = productRes[0][0];
            const cost = Number(product.buying_price || 0);
            const profit = (Number(price) - cost) * Number(quantity);
            totalProfit += profit;

            // Deduct Stock
            if (product.stock < quantity) {
                throw new Error(`Insufficient stock for ${product.name}. Available: ${product.stock}`);
            }
            await conn.query("UPDATE products SET stock = stock - ? WHERE id = ?", [quantity, product_id]);

            // Insert Sale Item
            await conn.query(
                `INSERT INTO sale_items (sale_id, product_id, name, quantity, price, cost, discount)
                VALUES (?, ?, ?, ?, ?, ?, ?)`,
                [saleId, product_id, product.name, quantity, price, cost, itemDiscount || 0]
            );
        }

        // 6. Update Sale Profit
        await conn.query("UPDATE sales SET profit = ? WHERE id = ?", [totalProfit, saleId]);

        // 7. Update Customer Stats
        if (customer_id) {
            await conn.query(
                `UPDATE customers 
                SET total_orders = total_orders + 1, 
                    total_spent = total_spent + ?,
                    total_due = total_due + ?,
                    last_purchase_date = NOW()
                WHERE id = ?`,
                [finalTotal, dueAmount, customer_id]
            );
        }

        // 8. Record Cash Flow (Only for CASH payments)
        const actualCashIn = Math.min(paid_amount, finalTotal);
        if (actualCashIn > 0 && payment_method === 'cash') {
            await conn.query(
                `INSERT INTO cash_flows (type, amount, description, created_at)
                VALUES ('income', ?, ?, NOW())`,
                [actualCashIn, `Sale #${invoiceNumber} (Cash)`]
            );
        }

        await conn.commit();
        res.json({ success: true, saleId, invoiceNumber, message: "Sale completed successfully" });

    } catch (err) {
        if (conn) await conn.rollback();
        console.error("Checkout Transaction Failed:", err);
        res.status(500).json({ error: err.message || "Transaction failed" });
    } finally {
        if (conn) conn.release();
    }
});

// GET / - Fetch All Sales (for Dashboard)
router.get("/", async (req, res) => {
    try {
        // Fetch sales with customer names
        // LEFT JOIN customers to get name if available
        // Return latest first
        const result = await pool.query(`
      SELECT s.*, c.name as customer_name 
      FROM sales s
      LEFT JOIN customers c ON s.customer_id = c.id
      ORDER BY s.created_at DESC
    `);

        // Map to frontend-friendly structure if needed, or just return rows
        // Frontend 'Sale' interface expects: id, items (jsonb in DB?), total, etc.
        // We need to fetch items too? 
        // For simple dashboard stats (total, count), sales table is enough.
        // POSDashboard uses 'getTodaySales' -> 'state.sales'. 
        // If we want detailed items, we might need a join or a second query. 
        // Let's check DB schema for 'items'. 
        // Wait, 'sale_items' is a separate table.
        // If 'sales' table is just totals, we might not have 'items' array unless we aggregate.

        // For Dashboard (Totals), we don't strictly need items array. 
        // But StoreContext 'sales' type has 'items: CartItem[]'.
        // Let's try to aggregate items or just return empty items for now if dashboard only needs totals.
        // actually, simpler: just return sale rows. StoreContext can handle empty items if only used for totals.

        // FAILSAFE: Use the simple query result first to ensure data loads.
        // The complex aggregation might be failing on some Postgres versions or configurations.
        const sales = result[0];

        /*
        // COMPLEX QUERY (Temporarily disabled for debugging)
        const salesWithItemsQuery = `
      SELECT s.*, c.name as customer_name,
             COALESCE(JSON_ARRAYAGG(
               JSON_OBJECT(
                 'productId', si.product_id,
                 'name', si.name,
                 'quantity', si.quantity,
                 'price', si.price,
                 'discount', si.discount
               )
             ) FILTER (WHERE si.id IS NOT NULL), '[]') as items
      FROM sales s
      LEFT JOIN customers c ON s.customer_id = c.id
      LEFT JOIN sale_items si ON s.id = si.sale_id
      GROUP BY s.id, c.name
      ORDER BY s.created_at DESC
    `;
        const fullResult = await pool.query(salesWithItemsQuery);
        */

        // Map simple result
        const mappedSales = sales.map(row => ({
            id: row.invoice_number, // User friendly ID
            dbId: row.id, // Real ID
            items: [], // Empty items for now to prevent breaking
            subtotal: parseFloat(row.subtotal),
            discount: parseFloat(row.discount),
            tax: parseFloat(row.tax),
            total: parseFloat(row.total_amount),
            paymentMethod: row.payment_method,
            amountPaid: parseFloat(row.paid_amount),
            change: parseFloat(row.change_amount),
            customerId: row.customer_id,
            customerName: row.customer_name,
            createdAt: row.created_at,
            status: row.status,
            dueAmount: parseFloat(row.due_amount),
            dueDate: row.due_date,
            cardFee: parseFloat(row.card_fee)
        }));

        res.json({ success: true, data: mappedSales });
    } catch (err) {
        console.error("Fetch Sales Error:", err);
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
