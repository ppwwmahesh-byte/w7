// routes/suppliers.js
const express = require('express');
const router = express.Router();
const pool = require('../db');
const { verifyToken, isAdmin } = require('../middleware/authMiddleware');

// =============================================
// SUPPLIER ROUTES
// =============================================

// =============================================
// SUPPLIER ROUTES
// =============================================

// All authenticated users can access supplier routes (cashiers need to create suppliers when adding products)
router.use(verifyToken);

// Get all suppliers
router.get('/', async (req, res) => {
  try {
    const { search } = req.query;

    let query = `
      SELECT s.*,
             COUNT(DISTINCT p.id) as product_count,
             COUNT(DISTINCT sb.id) as bill_count,
             COALESCE(SUM(sb.due_amount), 0) as total_due
      FROM suppliers s
      LEFT JOIN products p ON s.id = p.supplier_id
      LEFT JOIN supplier_bills sb ON s.id = sb.supplier_id
      WHERE 1=1
    `;

    const params = [];
    let paramCount = 1;

    if (search) {
      query += ` AND (s.name LIKE ? OR s.phone LIKE ? OR s.email LIKE ?)`;
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }

    query += ' GROUP BY s.id ORDER BY s.name';

    const result = await pool.query(query, params);

    res.json({
      success: true,
      data: result[0]
    });
  } catch (error) {
    console.error('Error fetching suppliers:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching suppliers',
      error: error.message
    });
  }
});

// Get single supplier with details
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;

    const supplierResult = await pool.query(`
      SELECT s.*,
             COUNT(DISTINCT p.id) as product_count,
             COUNT(DISTINCT sb.id) as bill_count,
             COALESCE(SUM(sb.total_amount), 0) as total_billed,
             COALESCE(SUM(sb.paid_amount), 0) as total_paid,
             COALESCE(SUM(sb.due_amount), 0) as total_due
      FROM suppliers s
      LEFT JOIN products p ON s.id = p.supplier_id
      LEFT JOIN supplier_bills sb ON s.id = sb.supplier_id
      WHERE s.id = ?
      GROUP BY s.id
    `, [id]);

    if (supplierResult[0].length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Supplier not found'
      });
    }

    // Get recent bills
    const billsResult = await pool.query(`
      SELECT * FROM supplier_bills
      WHERE supplier_id = ?
      ORDER BY bill_date DESC, created_at DESC
      LIMIT 10
    `, [id]);

    // Get products from this supplier
    const productsResult = await pool.query(`
      SELECT id, name, stock, buying_price, price
      FROM products
      WHERE supplier_id = ?
      ORDER BY name
      LIMIT 20
    `, [id]);

    res.json({
      success: true,
      data: {
        ...supplierResult[0][0],
        recent_bills: billsResult[0],
        products: productsResult[0]
      }
    });
  } catch (error) {
    console.error('Error fetching supplier:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching supplier',
      error: error.message
    });
  }
});

// Create new supplier
router.post('/', async (req, res) => {
  try {
    const {
      name,
      phone,
      email,
      address,
      business_logo_data_url
    } = req.body;

    if (!name) {
      return res.status(400).json({
        success: false,
        message: 'Supplier name is required'
      });
    }

    const result = await pool.query(`
      INSERT INTO suppliers (name, phone, email, address, business_logo_data_url)
      VALUES (?, ?, ?, ?, ?)
    `, [name, phone, email, address, business_logo_data_url || null]);

    // MySQL INSERT returns ResultSetHeader, fetch the created supplier by insertId
    const insertId = result[0].insertId;
    const [rows] = await pool.query('SELECT * FROM suppliers WHERE id = ?', [insertId]);

    res.status(201).json({
      success: true,
      message: 'Supplier created successfully',
      data: rows[0]
    });
  } catch (error) {
    console.error('Error creating supplier:', error);
    res.status(500).json({
      success: false,
      message: 'Error creating supplier',
      error: error.message
    });
  }
});

// Update supplier
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const {
      name,
      phone,
      email,
      address,
      business_logo_data_url
    } = req.body;

    const result = await pool.query(`
      UPDATE suppliers 
      SET name = ?, phone = ?, email = ?, address = ?, business_logo_data_url = ?
      WHERE id = ?
    `, [name, phone, email, address, business_logo_data_url || null, id]);

    if (result[0].affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: 'Supplier not found'
      });
    }

    const [rows] = await pool.query('SELECT * FROM suppliers WHERE id = ?', [id]);

    res.json({
      success: true,
      message: 'Supplier updated successfully',
      data: rows[0]
    });
  } catch (error) {
    console.error('Error updating supplier:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating supplier',
      error: error.message
    });
  }
});

// Delete supplier (admin/owner only)
router.delete('/:id', isAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    // Check if supplier has products
    const productCheck = await pool.query(
      'SELECT COUNT(*) as count FROM products WHERE supplier_id = ?',
      [id]
    );

    if (parseInt(productCheck[0][0].count) > 0) {
      return res.status(400).json({
        success: false,
        message: 'Cannot delete supplier with existing products. Please reassign or delete products first.'
      });
    }

    // Check if supplier has bills
    const billCheck = await pool.query(
      'SELECT COUNT(*) as count FROM supplier_bills WHERE supplier_id = ?',
      [id]
    );

    if (parseInt(billCheck[0][0].count) > 0) {
      return res.status(400).json({
        success: false,
        message: 'Cannot delete supplier with existing bills.'
      });
    }

    const result = await pool.query(
      'DELETE FROM suppliers WHERE id = ? ',
      [id]
    );

    if (result[0].length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Supplier not found'
      });
    }

    res.json({
      success: true,
      message: 'Supplier deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting supplier:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting supplier',
      error: error.message
    });
  }
});

module.exports = router;
