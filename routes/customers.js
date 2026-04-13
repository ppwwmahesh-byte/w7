const express = require("express");
const router = express.Router();
const pool = require("../db");

// GET all customers (with optional search)
router.get("/", async (req, res) => {
    try {
        const { search, debtors_only } = req.query;
        let query = "SELECT * FROM customers";
        let params = [];
        let conditions = [];

        if (search) {
            conditions.push("(LOWER(name) LIKE ? OR phone LIKE ?)");
            params.push(`%${search.toLowerCase()}%`, `%${search.toLowerCase()}%`);
        }

        if (debtors_only === 'true') {
            conditions.push("total_due > 0");
        }

        if (conditions.length > 0) {
            query += " WHERE " + conditions.join(" AND ");
        }

        query += " ORDER BY last_purchase_date DESC";

        const result = await pool.query(query, params);
        res.json(result[0]);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: "Server error" });
    }
});

// GET single customer history
router.get("/:id/history", async (req, res) => {
    try {
        const { id } = req.params;
        const history = await pool.query(
            `SELECT s.*, 
        (SELECT CONCAT('[', COALESCE(GROUP_CONCAT(si), ''), ']') FROM sale_items si WHERE si.sale_id = s.id) as items
       FROM sales s 
       WHERE s.customer_id = ? 
       ORDER BY s.created_at DESC`,
            [id]
        );
        res.json(history[0]);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: "Server error" });
    }
});

// POST create customer
router.post("/", async (req, res) => {
    try {
        const { name, phone, email, address, birthday } = req.body;
        if (!name || !phone) {
            return res.status(400).json({ error: "Name and Phone are required" });
        }

        const [result] = await pool.query(
            "INSERT INTO customers (name, phone, email, address, birthday) VALUES (?, ?, ?, ?, ?) ",
            [name, phone, email, address, birthday || null]
        );

        // Fetch the newly created customer
        const [customers] = await pool.query("SELECT * FROM customers WHERE id = ?", [result.insertId]);
        res.json(customers[0]);
    } catch (err) {
        // Check for unique constraint violation on phone (MySQL/MariaDB code is usually 1062)
        if (err.errno === 1062 || err.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ error: "Customer with this phone number already exists" });
        }
        console.error(err);
        res.status(500).json({ error: "Server error" });
    }
});

// PUT update customer
router.put("/:id", async (req, res) => {
    try {
        const { id } = req.params;
        const { name, phone, email, address, birthday } = req.body;
        await pool.query(
            "UPDATE customers SET name=?, phone=?, email=?, address=?, birthday=? WHERE id=? ",
            [name, phone, email, address, birthday || null, id]
        );

        const [customers] = await pool.query("SELECT * FROM customers WHERE id = ?", [id]);
        if (customers.length === 0) return res.status(404).json({ error: "Customer not found" });
        res.json(customers[0]);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: "Server error" });
    }
});

module.exports = router;
