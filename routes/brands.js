// routes/brands.js
const express = require('express');
const router = express.Router();
const pool = require('../db');
const { verifyToken, isAdmin } = require('../middleware/authMiddleware');

// =============================================
// BRAND ROUTES
// =============================================

// Get all brands
router.get('/', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT b.*,
             COUNT(p.id) as product_count
      FROM brands b
      LEFT JOIN products p ON b.id = p.brand_id
      GROUP BY b.id
      ORDER BY b.name
    `);

    res.json({
      success: true,
      data: result[0]
    });
  } catch (error) {
    console.error('Error fetching brands:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching brands',
      error: error.message
    });
  }
});

// Get single brand
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;

    const result = await pool.query(`
      SELECT b.*,
             COUNT(p.id) as product_count
      FROM brands b
      LEFT JOIN products p ON b.id = p.brand_id
      WHERE b.id = ?
      GROUP BY b.id
    `, [id]);

    if (result[0].length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Brand not found'
      });
    }

    res.json({
      success: true,
      data: result[0][0]
    });
  } catch (error) {
    console.error('Error fetching brand:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching brand',
      error: error.message
    });
  }
});

// Create brand (any authenticated user)
router.post('/', verifyToken, async (req, res) => {
  try {
    const { name, slug, logo_url, description } = req.body;

    if (!name || !slug) {
      return res.status(400).json({
        success: false,
        message: 'Name and slug are required'
      });
    }

    const result = await pool.query(`
      INSERT INTO brands (name, slug, logo_url, description)
      VALUES (?, ?, ?, ?)
    `, [name, slug, logo_url, description]);

    res.status(201).json({
      success: true,
      message: 'Brand created successfully',
      data: {
        id: result[0].insertId,
        name, slug, logo_url, description
      }
    });
  } catch (error) {
    console.error('Error creating brand:', error);

    if (error.code === '23505' || error.errno === 1062) {
      return res.status(400).json({
        success: false,
        message: 'Brand with this name or slug already exists'
      });
    }

    res.status(500).json({
      success: false,
      message: 'Error creating brand',
      error: error.message
    });
  }
});

// Update brand
router.put('/:id', verifyToken, isAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { name, slug, logo_url, description } = req.body;

    const result = await pool.query(`
      UPDATE brands 
      SET name = ?, slug = ?, logo_url = ?, description = ?
      WHERE id = ?
    `, [name, slug, logo_url, description, id]);

    if (result[0].affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: 'Brand not found'
      });
    }

    res.json({
      success: true,
      message: 'Brand updated successfully',
      data: {
        id, name, slug, logo_url, description
      }
    });
  } catch (error) {
    console.error('Error updating brand:', error);

    if (error.code === '23505' || error.errno === 1062) {
      return res.status(400).json({
        success: false,
        message: 'Brand with this name or slug already exists'
      });
    }

    res.status(500).json({
      success: false,
      message: 'Error updating brand',
      error: error.message
    });
  }
});

// Delete brand
router.delete('/:id', verifyToken, isAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    // Check if brand has products
    const productCheck = await pool.query(
      'SELECT COUNT(*) as count FROM products WHERE brand_id = ?',
      [id]
    );

    if (parseInt(productCheck[0][0].count) > 0) {
      return res.status(400).json({
        success: false,
        message: 'Cannot delete brand with existing products'
      });
    }

    const result = await pool.query(
      'DELETE FROM brands WHERE id = ? ',
      [id]
    );

    if (result[0].length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Brand not found'
      });
    }

    res.json({
      success: true,
      message: 'Brand deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting brand:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting brand',
      error: error.message
    });
  }
});

module.exports = router;
