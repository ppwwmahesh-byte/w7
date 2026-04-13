// routes/supplierBills.js
const express = require('express');
const router = express.Router();
const pool = require('../db');
const { verifyToken, isAdmin } = require('../middleware/authMiddleware');

// =============================================
// SUPPLIER BILL ROUTES
// =============================================

// =============================================
// SUPPLIER BILL ROUTES
// =============================================

router.use(verifyToken);

// Get all supplier bills with filters
router.get('/', async (req, res) => {
  try {
    const {
      supplier_id,
      status,
      from_date,
      to_date,
      search
    } = req.query;

    let query = `
      SELECT sb.*, 
             s.name as supplier_name,
             s.phone as supplier_phone,
             s.email as supplier_email,
             s.address as supplier_address,
             (SELECT COUNT(*) FROM supplier_bill_items WHERE bill_id = sb.id) as item_count,
             (SELECT SUM(amount) FROM bill_payments WHERE bill_id = sb.id) as total_paid
      FROM supplier_bills sb
      INNER JOIN suppliers s ON sb.supplier_id = s.id
      WHERE 1=1
    `;

    const params = [];
    let paramCount = 1;

    if (supplier_id) {
      query += ` AND sb.supplier_id = $${paramCount}`;
      params.push(supplier_id);
      paramCount++;
    }

    if (status) {
      query += ` AND sb.status = $${paramCount}`;
      params.push(status);
      paramCount++;
    }

    if (from_date) {
      query += ` AND sb.bill_date >= $${paramCount}`;
      params.push(from_date);
      paramCount++;
    }

    if (to_date) {
      query += ` AND sb.bill_date <= $${paramCount}`;
      params.push(to_date);
      paramCount++;
    }

    if (search) {
      query += ` AND (sb.bill_number ILIKE $${paramCount} OR s.name ILIKE $${paramCount})`;
      params.push(`%${search}%`);
      paramCount++;
    }

    query += ' ORDER BY sb.bill_date DESC, sb.created_at DESC';

    const result = await pool.query(query, params);

    res.json({
      success: true,
      data: result[0]
    });
  } catch (error) {
    console.error('Error fetching supplier bills:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching supplier bills',
      error: error.message
    });
  }
});

// Get single supplier bill with items and payments
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;

    // Get bill details (Try matching ID or Bill Number)
    let billQuery = `
      SELECT sb.*, 
             s.name as supplier_name,
             s.phone as supplier_phone,
             s.email as supplier_email,
             s.address as supplier_address,
             s.business_logo_data_url
      FROM supplier_bills sb
      INNER JOIN suppliers s ON sb.supplier_id = s.id
      WHERE sb.bill_number = ?
    `;

    // Check if input is numeric (could be internal ID)
    if (!isNaN(id)) {
      billQuery = `
         SELECT sb.*, 
                s.name as supplier_name,
                s.phone as supplier_phone,
                s.email as supplier_email,
                s.address as supplier_address,
                s.business_logo_data_url
         FROM supplier_bills sb
         INNER JOIN suppliers s ON sb.supplier_id = s.id
         WHERE sb.id = ? OR sb.bill_number = ?
       `;
    }

    const billResult = await pool.query(billQuery, [id]);

    if (billResult[0].length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Supplier bill not found'
      });
    }

    const bill = billResult[0][0];
    const internalId = bill.id; // Correct ID for foreign keys

    // Get bill items using internal ID
    const itemsResult = await pool.query(`
      SELECT sbi.*, 
             p.name as product_name,
             p.slug as product_slug,
             b.name as brand_name,
             c.name as category_name
      FROM supplier_bill_items sbi
      INNER JOIN products p ON sbi.product_id = p.id
      LEFT JOIN brands b ON p.brand_id = b.id
      LEFT JOIN categories c ON p.category_id = c.id
      WHERE sbi.bill_id = ?
      ORDER BY sbi.id
    `, [internalId]);

    // Get payments using internal ID
    const paymentsResult = await pool.query(`
      SELECT * FROM bill_payments
      WHERE bill_id = ?
      ORDER BY payment_date, created_at
    `, [internalId]);

    res.json({
      success: true,
      data: {
        ...bill,
        items: itemsResult[0],
        payments: paymentsResult[0]
      }
    });
  } catch (error) {
    console.error('Error fetching supplier bill:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching supplier bill',
      error: error.message
    });
  }
});

// Generate bill number
async function generateBillNumber(client) {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, '0');

  const prefix = `SB-${year}${month}-`;

  // Get last bill number for this month
  const result = await client.query(
    `SELECT bill_number FROM supplier_bills 
     WHERE bill_number LIKE ? 
     ORDER BY bill_number DESC 
     LIMIT 1`,
    [`${prefix}%`]
  );

  let nextNumber = 1;
  if (result[0].length > 0) {
    const lastNumber = result[0][0].bill_number.split('-').pop();
    nextNumber = parseInt(lastNumber) + 1;
  }

  return `${prefix}${String(nextNumber).padStart(4, '0')}`;
}

// Create new supplier bill
router.post('/', async (req, res) => {
  const client = await pool.getConnection();

  try {
    await client.beginTransaction();

    const {
      supplier_id,
      bill_date,
      due_date, // Optional due date for payment
      items, // Array of { product_id, quantity, unit_cost }
      payments, // Array of payment objects
      notes
    } = req.body;

    // Validate inputs
    if (!supplier_id || !items || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Supplier ID and items are required'
      });
    }

    // Generate bill number
    const bill_number = await generateBillNumber(client);

    // Get current tax rate
    const settingsRes = await client.query('SELECT tax_rate FROM shop_settings WHERE id = 1');
    const tax_rate = settingsRes[0][0]?.tax_rate || 0;

    // Calculate subtotal
    let subtotal = 0;
    for (const item of items) {
      subtotal += parseFloat(item.unit_cost) * parseInt(item.quantity);
    }

    // Calculate tax and final total
    const tax_amount = subtotal * (parseFloat(tax_rate) / 100);
    const total_amount = subtotal + tax_amount;

    // Calculate paid amount
    let paid_amount = 0;
    if (payments && payments.length > 0) {
      for (const payment of payments) {
        paid_amount += parseFloat(payment.amount);
      }
    }

    const due_amount = total_amount - paid_amount;

    // Determine status
    let status = 'pending';
    if (due_amount <= 0.01) {
      status = 'paid';
    } else if (paid_amount > 0) {
      status = 'partial';
    }

    // Insert bill with due_date and tax_amount
    const billResult = await client.query(`
      INSERT INTO supplier_bills 
      (bill_number, supplier_id, bill_date, due_date, total_amount, tax_amount, paid_amount, due_amount, status, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      
    `, [bill_number, supplier_id, bill_date, due_date || null, total_amount, tax_amount, paid_amount, due_amount, status, notes]);

    const billId = billResult[0].insertId;
    // Note: In mysql2, insertId is directly on the result[0] for INSERTs usually, or we can fetch the row.
    // However, the original code used 'billResult[0][0]' which implies it expects a RETURNING clause or similar.
    // But this is MariaDB/MySQL. SELECT LAST_INSERT_ID() or using the result object is standard.
    // The previous code had: const bill = billResult[0][0]; which is incorrect for mysql2 INSERT.
    // I will fix it to use insertId.

    const [newBillRes] = await client.query('SELECT * FROM supplier_bills WHERE id = ?', [billId]);
    const bill = newBillRes[0];

    // Insert bill items and update product stock
    for (const item of items) {
      const total_cost = parseFloat(item.unit_cost) * parseInt(item.quantity);

      // Insert bill item
      await client.query(`
        INSERT INTO supplier_bill_items 
        (bill_id, product_id, quantity, unit_cost, total_cost)
        VALUES (?, ?, ?, ?, ?)
      `, [bill.id, item.product_id, item.quantity, item.unit_cost, total_cost]);

      // Get current stock - with safety check
      const stockResult = await client.query(
        'SELECT stock FROM products WHERE id = ?',
        [item.product_id]
      );

      // SAFETY CHECK: Ensure product exists
      if (!stockResult[0] || stockResult[0].length === 0) {
        throw new Error(`Product with ID ${item.product_id} not found in database`);
      }

      const previous_stock = stockResult[0][0].stock || 0;
      const new_stock = previous_stock + parseInt(item.quantity);

      // Update product stock
      await client.query(
        'UPDATE products SET stock = ?, in_stock = true WHERE id = ?',
        [new_stock, item.product_id]
      );

      // Record stock history
      await client.query(`
        INSERT INTO product_stock_history 
        (product_id, change_type, quantity_change, previous_stock, new_stock, reference_id, reference_type, notes)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `, [
        item.product_id,
        'PURCHASE',
        item.quantity,
        previous_stock,
        new_stock,
        bill.id,
        'SUPPLIER_BILL',
        `Purchase from supplier - Bill ${bill_number}`
      ]);

      // Update buying price if provided
      if (item.unit_cost) {
        await client.query(
          'UPDATE products SET buying_price = ? WHERE id = ?',
          [item.unit_cost, item.product_id]
        );
      }
    }

    // Insert payments
    if (payments && payments.length > 0) {
      for (const payment of payments) {
        await client.query(`
          INSERT INTO bill_payments 
          (bill_id, payment_method, amount, payment_date, cheque_number, cheque_date, notes)
          VALUES (?, ?, ?, ?, ?, ?, ?)
        `, [
          bill.id,
          payment.payment_method,
          payment.amount,
          payment.payment_date,
          payment.cheque_number || null,
          payment.cheque_date || null,
          payment.notes || null
        ]);
      }
    }

    await client.commit();

    res.status(201).json({
      success: true,
      message: 'Supplier bill created successfully',
      data: {
        ...bill,
        bill_number
      }
    });
  } catch (error) {
    await client.rollback();
    console.error('Error creating supplier bill:', error);
    res.status(500).json({
      success: false,
      message: 'Error creating supplier bill',
      error: error.message
    });
  } finally {
    client.release();
  }
});

// Add payment to existing bill
router.post('/:id/payments', async (req, res) => {
  const client = await pool.getConnection();

  try {
    await client.beginTransaction();

    const { id } = req.params;
    const {
      payment_method,
      amount,
      payment_date,
      cheque_number,
      cheque_date,
      notes
    } = req.body;

    // Get current bill (Try matching ID or Bill Number)
    let billQuery = 'SELECT * FROM supplier_bills WHERE bill_number = ?';
    if (!isNaN(id)) {
      billQuery = 'SELECT * FROM supplier_bills WHERE id = ? OR bill_number = ?';
    }

    const billResult = await client.query(billQuery, [id]);

    if (billResult[0].length === 0) {
      await client.rollback();
      return res.status(404).json({
        success: false,
        message: 'Bill not found'
      });
    }

    const bill = billResult[0][0];
    const internalId = bill.id;

    // Validate payment amount
    if (parseFloat(amount) > parseFloat(bill.due_amount)) {
      await client.rollback();
      return res.status(400).json({
        success: false,
        message: 'Payment amount exceeds due amount'
      });
    }

    // Insert payment
    await client.query(`
      INSERT INTO bill_payments 
      (bill_id, payment_method, amount, payment_date, cheque_number, cheque_date, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `, [internalId, payment_method, amount, payment_date, cheque_number, cheque_date, notes]);

    // If payment is CASH, record it in cash_flows
    if (payment_method === 'CASH') {
      await client.query(`
         INSERT INTO cash_flows (type, amount, description, created_at)
         VALUES (?, ?, ?, ?)
       `, ['OUT', amount, `Supplier Bill Payment - Bill #${bill.bill_number}`, payment_date]);
    }

    // Update bill
    const new_paid_amount = parseFloat(bill.paid_amount) + parseFloat(amount);
    const new_due_amount = parseFloat(bill.total_amount) - new_paid_amount;
    const { next_due_date } = req.body;

    let new_status = 'pending';
    if (new_due_amount <= 0) {
      new_status = 'paid';
    } else if (new_paid_amount > 0) {
      new_status = 'partial';
    }

    // Construct update query dynamically to handle optional due_date update
    let updateQuery = `
      UPDATE supplier_bills 
      SET paid_amount = ?, due_amount = ?, status = ?
    `;
    const queryParams = [new_paid_amount, new_due_amount, new_status];
    let paramCount = 4;

    if (next_due_date && new_status !== 'paid') {
      updateQuery += `, due_date = $${paramCount}`;
      queryParams.push(next_due_date);
      paramCount++;
    }

    updateQuery += ` WHERE id = $${paramCount - 1}`;
    queryParams.push(internalId); // internalId is the last param if due_date is added, or 4th if not? Wait.
    // Let's re-index carefully.
    // Base params: ?, ?, ?.
    // if next_due_date: ? = next_due_date. 
    // WHERE id = ? (or ? if no date).

    // Simpler: Just run two updates or one smarter one.
    // Let's stick to the specific query structure.

    if (next_due_date && new_status !== 'paid') {
      await client.query(`
         UPDATE supplier_bills 
         SET paid_amount = ?, due_amount = ?, status = ?, due_date = ?
         WHERE id = ?
       `, [new_paid_amount, new_due_amount, new_status, next_due_date, internalId]);
    } else {
      await client.query(`
         UPDATE supplier_bills 
         SET paid_amount = ?, due_amount = ?, status = ?
         WHERE id = ?
       `, [new_paid_amount, new_due_amount, new_status, internalId]);
    }

    await client.commit();

    res.json({
      success: true,
      message: 'Payment added successfully'
    });
  } catch (error) {
    await client.rollback();
    console.error('Error adding payment:', error);
    res.status(500).json({
      success: false,
      message: 'Error adding payment',
      error: error.message
    });
  } finally {
    client.release();
  }
});

// Update supplier bill status
router.patch('/:id/status', async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const validStatuses = ['paid', 'partial', 'pending', 'overdue'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid status'
      });
    }

    // Determine valid identifier (ID vs Bill Number)
    let updateQuery = 'UPDATE supplier_bills SET status = ? WHERE bill_number = ? ';
    let queryParam = id;

    if (!isNaN(id)) {
      // If it's a number, try to update by ID
      // Note: This is slightly ambiguous if a bill_number COULD be purely numeric, but usually safe for "SB-..."
      // A safer way is to find it first, but for a simple status update, we can try ID first.
      // Actually, let's stick to the lookup pattern to be 100% robust.
      updateQuery = 'UPDATE supplier_bills SET status = ? WHERE id = ? ';
    }

    // Better Approach: Resolve ID first
    let lookupQuery = 'SELECT id FROM supplier_bills WHERE bill_number = ?';
    if (!isNaN(id)) lookupQuery = 'SELECT id FROM supplier_bills WHERE id = ? OR bill_number = ?';

    const lookupRes = await pool.query(lookupQuery, [id]);

    if (lookupRes[0].length === 0) {
      return res.status(404).json({ success: false, message: 'Bill not found' });
    }

    const internalId = lookupRes[0][0].id;

    const result = await pool.query(
      'UPDATE supplier_bills SET status = ? WHERE id = ? ',
      [status, internalId]
    );

    if (result[0].affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: 'Bill not found'
      });
    }

    res.json({
      success: true,
      message: 'Bill status updated successfully'
    });
  } catch (error) {
    console.error('Error updating bill status:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating bill status',
      error: error.message
    });
  }
});

// Delete supplier bill (with caution - should probably be restricted)
router.delete('/:id', async (req, res) => {
  const client = await pool.getConnection();

  try {
    await client.beginTransaction();

    const { id } = req.params;

    // Resolve ID
    let lookupQuery = 'SELECT id FROM supplier_bills WHERE bill_number = ?';
    if (!isNaN(id)) lookupQuery = 'SELECT id FROM supplier_bills WHERE id = ? OR bill_number = ?';
    const lookupRes = await client.query(lookupQuery, [id]);

    if (lookupRes[0].length === 0) {
      await client.rollback();
      return res.status(404).json({ success: false, message: 'Bill not found' });
    }
    const internalId = lookupRes[0][0].id;

    // Get bill items to reverse stock changes
    const itemsResult = await client.query(
      'SELECT product_id, quantity FROM supplier_bill_items WHERE bill_id = ?',
      [internalId]
    );

    // Reverse stock changes
    for (const item of itemsResult[0]) {
      const stockResult = await client.query(
        'SELECT stock FROM products WHERE id = ?',
        [item.product_id]
      );

      if (stockResult[0].length > 0) {
        const current_stock = stockResult[0][0].stock;
        const new_stock = current_stock - item.quantity;

        await client.query(
          'UPDATE products SET stock = ? WHERE id = ?',
          [new_stock, item.product_id]
        );

        // Record stock history
        await client.query(`
            INSERT INTO product_stock_history 
            (product_id, change_type, quantity_change, previous_stock, new_stock, reference_id, reference_type, notes)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
          `, [
          item.product_id,
          'ADJUSTMENT',
          -item.quantity,
          current_stock,
          new_stock,
          internalId,
          'SUPPLIER_BILL',
          'Bill deleted - stock reversed'
        ]);
      }
    }

    // Delete bill (cascade will delete items and payments)
    const result = await client.query(
      'DELETE FROM supplier_bills WHERE id = ? ',
      [internalId]
    );

    if (result[0].affectedRows === 0) {
      await client.rollback();
      return res.status(404).json({
        success: false,
        message: 'Bill not found'
      });
    }

    await client.commit();

    res.json({
      success: true,
      message: 'Supplier bill deleted successfully'
    });
  } catch (error) {
    await client.rollback();
    console.error('Error deleting supplier bill:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting supplier bill',
      error: error.message
    });
  } finally {
    client.release();
  }
});

// Get supplier bill statistics
router.get('/stats/summary', async (req, res) => {
  try {
    const { supplier_id, from_date, to_date } = req.query;

    let query = `
      SELECT 
        COUNT(*) as total_bills,
        SUM(total_amount) as total_amount,
        SUM(paid_amount) as total_paid,
        SUM(due_amount) as total_due,
        COUNT(CASE WHEN status = 'paid' THEN 1 END) as paid_bills,
        COUNT(CASE WHEN status = 'partial' THEN 1 END) as partial_bills,
        COUNT(CASE WHEN status = 'pending' THEN 1 END) as pending_bills
      FROM supplier_bills
      WHERE 1=1
    `;

    const params = [];
    let paramCount = 1;

    if (supplier_id) {
      query += ` AND supplier_id = ?`;
      params.push(supplier_id);
    }

    if (from_date) {
      query += ` AND bill_date >= ?`;
      params.push(from_date);
    }

    if (to_date) {
      query += ` AND bill_date <= ?`;
      params.push(to_date);
    }

    const result = await pool.query(query, params);

    res.json({
      success: true,
      data: result[0][0]
    });
  } catch (error) {
    console.error('Error fetching bill statistics:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching bill statistics',
      error: error.message
    });
  }
});

module.exports = router;
