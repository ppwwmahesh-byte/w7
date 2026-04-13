// routes/products.js
const express = require('express');
const router = express.Router();
const pool = require('../db');
const { verifyToken, isAdmin } = require('../middleware/authMiddleware');

// =============================================
// PRODUCT ROUTES
// =============================================

// Product Routes - Version 3 (Clean Int Check)
console.log('✅ PRODUCT ROUTES LOADED: Version 3 (Clean Int + Clean Images)');

// Get all products with filters
router.get('/', async (req, res) => {
  try {
    const {
      search,
      category_id,
      brand_id,
      supplier_id,
      visibility,
      in_stock,
      is_featured,
      is_new_arrival,
      is_best_deal
    } = req.query;

    let query = `
      SELECT p.*, 
             c.name as category_name, 
             b.name as brand_name,
             s.name as supplier_name,
             (SELECT COALESCE(CONCAT('[', GROUP_CONCAT(JSON_OBJECT('id', id, 'code', code)), ']'), '[]') 
              FROM barcodes WHERE product_id = p.id) as barcodes
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      LEFT JOIN brands b ON p.brand_id = b.id
      LEFT JOIN suppliers s ON p.supplier_id = s.id
      WHERE 1=1
    `;

    const params = [];

    if (search) {
      query += ` AND (p.name LIKE ? OR p.description LIKE ?)`;
      params.push(`%${search}%`, `%${search}%`);
    }

    if (category_id) {
      query += ` AND p.category_id = ?`;
      params.push(category_id);
    }

    if (brand_id) {
      query += ` AND p.brand_id = ?`;
      params.push(brand_id);
    }

    if (supplier_id) {
      query += ` AND p.supplier_id = ?`;
      params.push(supplier_id);
    }

    if (visibility) {
      query += ` AND p.visibility = ?`;
      params.push(visibility);
    }

    if (in_stock !== undefined) {
      query += ` AND p.in_stock = ?`;
      params.push(in_stock === 'true');
    }

    if (is_featured !== undefined) {
      query += ` AND p.is_featured = ?`;
      params.push(is_featured === 'true');
    }

    if (is_new_arrival !== undefined) {
      query += ` AND p.is_new_arrival = ?`;
      params.push(is_new_arrival === 'true');
    }

    if (is_best_deal !== undefined) {
      query += ` AND p.is_best_deal = ?`;
      params.push(is_best_deal === 'true');
    }

    query += ' ORDER BY p.created_at DESC';

    const result = await pool.query(query, params);

    res.json({
      success: true,
      data: result[0]
    });
  } catch (error) {
    console.error('Error fetching products:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching products',
      error: error.message
    });
  }
});

// Get single product by ID
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;

    const result = await pool.query(`
      SELECT p.*, 
             c.name as category_name, 
             b.name as brand_name,
             s.name as supplier_name,
             (SELECT CONCAT('[', COALESCE(GROUP_CONCAT(JSON_OBJECT('id', id, 'code', code), ''), ']')) 
              FROM barcodes WHERE product_id = p.id) as barcodes
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      LEFT JOIN brands b ON p.brand_id = b.id
      LEFT JOIN suppliers s ON p.supplier_id = s.id
      WHERE p.id = ?
    `, [id]);

    if (result[0].length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Product not found'
      });
    }

    res.json({
      success: true,
      data: result[0][0]
    });
  } catch (error) {
    console.error('Error fetching product:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching product',
      error: error.message
    });
  }
});

// Create new product (any authenticated user)
router.post('/', verifyToken, async (req, res) => {
  let client;
  try {
    client = await pool.getConnection();
    await client.beginTransaction();
    const {
      name, slug, description, price, original_price, discount,
      images, category_id, brand_id, supplier_id,
      stock, in_stock, warranty, is_featured, is_new_arrival, is_best_deal,
      specs, visibility, buying_price, barcodes, location, low_stock_threshold,
      public_qty, medium_wholesale_price, medium_wholesale_qty,
      wholesale_price, wholesale_qty, distributor_price, distributor_qty
    } = req.body;

    // DEBUG: Log incoming request
    console.log('------------------------------------------------');
    console.log('Incoming Product Data:', JSON.stringify(req.body, null, 2));

    // Data cleaning: Convert empty strings to null for IDs, numbers for numeric fields
    const cleanInt = (val) => {
      if (!val) return null;
      const parsed = parseInt(val);
      return isNaN(parsed) ? null : parsed;
    };

    const cleanFloat = (val) => {
      if (!val) return 0;
      const parsed = parseFloat(val);
      return isNaN(parsed) ? 0 : parsed;
    };

    const safe_category_id = cleanInt(category_id);
    const safe_brand_id = cleanInt(brand_id);
    const safe_supplier_id = cleanInt(supplier_id);
    const safe_stock = cleanInt(stock) || 0;
    const safe_price = cleanFloat(price);
    const safe_original_price = cleanFloat(original_price);
    const safe_discount = cleanFloat(discount);
    const safe_buying_price = cleanFloat(buying_price);
    const safe_low_stock_threshold = cleanInt(low_stock_threshold) || 5;

    const safe_public_qty = cleanInt(public_qty) || 1;
    const safe_medium_wholesale_price = cleanFloat(medium_wholesale_price) || null;
    const safe_medium_wholesale_qty = cleanInt(medium_wholesale_qty) || null;
    const safe_wholesale_price = cleanFloat(wholesale_price) || null;
    const safe_wholesale_qty = cleanInt(wholesale_qty) || null;
    const safe_distributor_price = cleanFloat(distributor_price) || null;
    const safe_distributor_qty = cleanInt(distributor_qty) || null;

    // Clean images array: remove empty strings, ensure it's an array
    const clean_images = Array.isArray(images) ? images.filter(img => img && img.trim() !== '') : [];

    console.log('Cleaned Data:', {
      safe_category_id, safe_brand_id, safe_supplier_id, safe_stock, safe_price, clean_images
    });

    // Check optional dependencies
    if (safe_category_id) {
      const catRes = await client.query('SELECT id FROM categories WHERE id = ?', [safe_category_id]);
      if (catRes[0].length === 0) throw new Error(`Category ID ${safe_category_id} not found`);
    }

    if (safe_brand_id) {
      const brandRes = await client.query('SELECT id FROM brands WHERE id = ?', [safe_brand_id]);
      if (brandRes[0].length === 0) throw new Error(`Brand ID ${safe_brand_id} not found`);
    }

    if (safe_supplier_id) {
      const supRes = await client.query('SELECT id FROM suppliers WHERE id = ?', [safe_supplier_id]);
      if (supRes[0].length === 0) throw new Error(`Supplier ID ${safe_supplier_id} not found`);
    }

    const itemSlug = slug || name.toLowerCase().replace(/ /g, '-').replace(/[^\w-]+/g, '');

    const productResult = await client.query(`
      INSERT INTO products (
        name, slug, description, price, original_price, discount,
        images, category_id, brand_id, supplier_id,
        stock, in_stock, warranty, is_featured, is_new_arrival, is_best_deal,
        specs, visibility, buying_price, location, low_stock_threshold,
        public_qty, medium_wholesale_price, medium_wholesale_qty,
        wholesale_price, wholesale_qty, distributor_price, distributor_qty
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      
    `, [
      name, itemSlug, description, safe_price, safe_original_price, safe_discount,
      JSON.stringify(clean_images), // FIX: Stringify images array for longtext column
      safe_category_id, safe_brand_id, safe_supplier_id,
      safe_stock, in_stock || false, warranty, is_featured || false, is_new_arrival || false, is_best_deal || false,
      JSON.stringify(specs || {}), visibility || 'both', safe_buying_price, location || '', safe_low_stock_threshold,
      safe_public_qty, safe_medium_wholesale_price, safe_medium_wholesale_qty,
      safe_wholesale_price, safe_wholesale_qty, safe_distributor_price, safe_distributor_qty
    ]);

    const productResults = await client.query('SELECT * FROM products WHERE id = ?', [productResult[0].insertId]);
    const product = productResults[0][0];

    // Insert barcodes if provided
    if (barcodes && barcodes.length > 0) {
      for (const barcode of barcodes) {
        await client.query(
          'INSERT INTO barcodes (product_id, code) VALUES (?, ?)',
          [product.id, barcode.code]
        );
      }
    }

    // Record stock history
    if (stock > 0) {
      await client.query(`
        INSERT INTO product_stock_history 
        (product_id, change_type, quantity_change, previous_stock, new_stock, notes)
        VALUES (?, ?, ?, ?, ?, ?)
      `, [product.id, 'ADJUSTMENT', stock, 0, stock, 'Initial stock']);
    }

    await client.query('COMMIT');

    res.status(201).json({
      success: true,
      message: 'Product created successfully',
      data: product
    });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error creating product:', error);

    if (error.code === '23505') { // Unique violation
      return res.status(400).json({
        success: false,
        message: 'Product with this slug or barcode already exists'
      });
    }

    res.status(500).json({
      success: false,
      message: 'Error creating product',
      error: error.message
    });
  } finally {
    client.release();
  }
});

// Update product (any authenticated user)
router.put('/:id', verifyToken, async (req, res) => {
  let client;

  try {
    client = await pool.getConnection();
    await client.beginTransaction();

    const { id } = req.params;
    const {
      name,
      slug,
      description,
      price,
      original_price,
      discount,
      images,
      category_id,
      brand_id,
      supplier_id,
      stock,
      in_stock,
      warranty,
      is_featured,
      is_new_arrival,
      is_best_deal,
      specs,
      visibility,
      buying_price,
      barcodes,
      location,
      low_stock_threshold,
      public_qty,
      medium_wholesale_price,
      medium_wholesale_qty,
      wholesale_price,
      wholesale_qty,
      distributor_price,
      distributor_qty
    } = req.body;

    // Helper to converting empty strings to null for foreign keys
    const cleanId = (id) => (id === '' || id === 'null' || id === undefined ? null : id);

    const safe_category_id = cleanId(category_id);
    const safe_brand_id = cleanId(brand_id);
    const safe_supplier_id = cleanId(supplier_id);

    // Get current stock for history
    const currentProduct = await client.query('SELECT stock FROM products WHERE id = ?', [id]);
    const previousStock = currentProduct[0][0]?.stock || 0;

    // Update product
    const result = await client.query(`
      UPDATE products SET
        name = ?, slug = ?, description = ?, price = ?, original_price = ?,
        discount = ?, images = ?, category_id = ?, brand_id = ?,
        supplier_id = ?, stock = ?, in_stock = ?, warranty = ?,
        is_featured = ?, is_new_arrival = ?, is_best_deal = ?,
        specs = ?, visibility = ?, buying_price = ?, location = ?, low_stock_threshold = ?,
        public_qty = ?, medium_wholesale_price = ?, medium_wholesale_qty = ?,
        wholesale_price = ?, wholesale_qty = ?, distributor_price = ?, distributor_qty = ?
      WHERE id = ?
      
    `, [
      name, slug, description, price, original_price, discount,
      typeof images === 'string' ? images : JSON.stringify(images || []),
      safe_category_id, safe_brand_id, safe_supplier_id, stock, in_stock,
      warranty, is_featured, is_new_arrival, is_best_deal,
      JSON.stringify(specs || {}), visibility, buying_price, location || '',
      low_stock_threshold || 10,
      public_qty || 1, medium_wholesale_price || null, medium_wholesale_qty || null,
      wholesale_price || null, wholesale_qty || null, distributor_price || null, distributor_qty || null,
      id
    ]);

    if (result[0].affectedRows === 0) {
      await client.rollback();
      return res.status(404).json({
        success: false,
        message: 'Product not found'
      });
    }

    // Update barcodes
    if (barcodes !== undefined) {
      // Delete old barcodes
      await client.query('DELETE FROM barcodes WHERE product_id = ?', [id]);

      // Insert new barcodes
      for (const barcode of barcodes) {
        await client.query(
          'INSERT INTO barcodes (product_id, code) VALUES (?, ?)',
          [id, barcode.code]
        );
      }
    }

    // Record stock change if stock changed
    if (stock !== previousStock) {
      await client.query(`
        INSERT INTO product_stock_history 
        (product_id, change_type, quantity_change, previous_stock, new_stock, notes)
        VALUES (?, ?, ?, ?, ?, ?)
      `, [
        id,
        'ADJUSTMENT',
        stock - previousStock,
        previousStock,
        stock,
        'Stock updated manually'
      ]);
    }

    await client.query('COMMIT');

    res.json({
      success: true,
      message: 'Product updated successfully',
      data: result[0][0]
    });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error updating product:', error);

    if (error.code === '23505') {
      return res.status(400).json({
        success: false,
        message: 'Product with this slug or barcode already exists'
      });
    }

    res.status(500).json({
      success: false,
      message: 'Error updating product',
      error: error.message
    });
  } finally {
    client.release();
  }
});

// Delete product
router.delete('/:id', verifyToken, isAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    const result = await pool.query('DELETE FROM products WHERE id = ? ', [id]);

    if (result[0].length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Product not found'
      });
    }

    res.json({
      success: true,
      message: 'Product deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting product:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting product',
      error: error.message
    });
  }
});

// =============================================
// BARCODE ROUTES
// =============================================

// Check if barcode is unique
router.get('/barcodes/check/:code', async (req, res) => {
  try {
    const { code } = req.params;
    const { exclude_product_id } = req.query;

    let query = 'SELECT id FROM barcodes WHERE code = ?';
    const params = [code];

    if (exclude_product_id) {
      query += ' AND product_id != ?';
      params.push(exclude_product_id);
    }

    const result = await pool.query(query, params);

    res.json({
      success: true,
      is_unique: result[0].length === 0
    });
  } catch (error) {
    console.error('Error checking barcode:', error);
    res.status(500).json({
      success: false,
      message: 'Error checking barcode',
      error: error.message
    });
  }
});

// Search product by barcode
router.get('/barcodes/search/:code', async (req, res) => {
  try {
    const { code } = req.params;

    const result = await pool.query(`
      SELECT p.*, 
             c.name as category_name, 
             b.name as brand_name,
             s.name as supplier_name
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      LEFT JOIN brands b ON p.brand_id = b.id
      LEFT JOIN suppliers s ON p.supplier_id = s.id
      INNER JOIN barcodes bc ON bc.product_id = p.id
      WHERE bc.code = ?
    `, [code]);

    if (result[0].length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Product not found with this barcode'
      });
    }

    res.json({
      success: true,
      data: result[0][0]
    });
  } catch (error) {
    console.error('Error searching barcode:', error);
    res.status(500).json({
      success: false,
      message: 'Error searching barcode',
      error: error.message
    });
  }
});

module.exports = router;
