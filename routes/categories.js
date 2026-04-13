// routes/categories.js
const express = require('express');
const router = express.Router();
const pool = require('../db');
const { verifyToken, isAdmin } = require('../middleware/authMiddleware');

// =============================================
// CATEGORY ROUTES
// =============================================

// Get all categories
router.get('/', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT c.*,
             COUNT(p.id) as product_count
      FROM categories c
      LEFT JOIN products p ON c.id = p.category_id
      GROUP BY c.id
      ORDER BY c.name
    `);

    res.json({
      success: true,
      data: result[0]
    });
  } catch (error) {
    console.error('Error fetching categories:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching categories',
      error: error.message
    });
  }
});

// Get single category
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;

    const result = await pool.query(`
      SELECT c.*,
             COUNT(p.id) as product_count
      FROM categories c
      LEFT JOIN products p ON c.id = p.category_id
      WHERE c.id = ?
      GROUP BY c.id
    `, [id]);

    if (result[0].length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Category not found'
      });
    }

    res.json({
      success: true,
      data: result[0][0]
    });
  } catch (error) {
    console.error('Error fetching category:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching category',
      error: error.message
    });
  }
});

// Create category (any authenticated user)
router.post('/', verifyToken, async (req, res) => {
  try {
    const { name, slug, description, image_url, parent_id, specs } = req.body;

    if (!name || !slug) {
      return res.status(400).json({
        success: false,
        message: 'Name and slug are required'
      });
    }

    const _parent_id = parent_id || null;
    const _specs = specs ? JSON.stringify(specs) : null;

    const result = await pool.query(`
      INSERT INTO categories (name, slug, description, image_url, parent_id, specs)
      VALUES (?, ?, ?, ?, ?, ?)
    `, [name, slug, description, image_url, _parent_id, _specs]);

    res.status(201).json({
      success: true,
      message: 'Category created successfully',
      data: {
        id: result[0].insertId,
        name, slug, description, image_url, parent_id: _parent_id, specs
      }
    });
  } catch (error) {
    console.error('Error creating category:', error);

    if (error.code === '23505' || error.errno === 1062) {
      return res.status(400).json({
        success: false,
        message: 'Category with this name or slug already exists'
      });
    }

    res.status(500).json({
      success: false,
      message: 'Error creating category',
      error: error.message
    });
  }
});

// Update category
router.put('/:id', verifyToken, isAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { name, slug, description, image_url, parent_id, specs } = req.body;

    const _parent_id = parent_id || null;
    const _specs = specs ? JSON.stringify(specs) : null;

    const result = await pool.query(`
      UPDATE categories 
      SET name = ?, slug = ?, description = ?, image_url = ?, parent_id = ?, specs = ?
      WHERE id = ?
    `, [name, slug, description, image_url, _parent_id, _specs, id]);

    if (result[0].affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: 'Category not found'
      });
    }

    res.json({
      success: true,
      message: 'Category updated successfully',
      data: {
        id, name, slug, description, image_url, parent_id: _parent_id, specs
      }
    });
  } catch (error) {
    console.error('Error updating category:', error);

    if (error.code === '23505' || error.errno === 1062) {
      return res.status(400).json({
        success: false,
        message: 'Category with this name or slug already exists'
      });
    }

    res.status(500).json({
      success: false,
      message: 'Error updating category',
      error: error.message
    });
  }
});

// Delete category
router.delete('/:id', verifyToken, isAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    // Check if category has products
    const productCheck = await pool.query(
      'SELECT COUNT(*) as count FROM products WHERE category_id = ?',
      [id]
    );

    if (parseInt(productCheck[0][0].count) > 0) {
      return res.status(400).json({
        success: false,
        message: 'Cannot delete category with existing products'
      });
    }

    const result = await pool.query(
      'DELETE FROM categories WHERE id = ? ',
      [id]
    );

    if (result[0].length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Category not found'
      });
    }

    res.json({
      success: true,
      message: 'Category deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting category:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting category',
      error: error.message
    });
  }
});

module.exports = router;
