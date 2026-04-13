const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");
require("dotenv").config();

// Existing routes
const authRoutes = require("./auth");
const shopSettingsRoutes = require("./shopSettings");

// New routes
const productsRoutes = require("./routes/products");
const categoriesRoutes = require("./routes/categories");
const brandsRoutes = require("./routes/brands");
const suppliersRoutes = require("./routes/suppliers");
const supplierBillsRoutes = require("./routes/supplierBills");
const expensesRoutes = require("./routes/expenses");
const cashFlowRoutes = require("./routes/cashFlow");
const notificationsRoutes = require("./routes/notifications");
const customersRoutes = require("./routes/customers");
const salesRoutes = require("./routes/sales");
const productRequestsRoutes = require("./routes/productRequests");
const superAdminRoutes = require("./routes/superAdmin");
const marketingRoutes = require("./routes/marketing");
const taxRoutes = require("./routes/tax");
const uploadRoutes = require("./routes/upload");

const app = express();

// =============================================
// MIDDLEWARE
// =============================================
app.use(helmet({
  crossOriginResourcePolicy: false,
})); // Security headers
app.use(cors());
app.use(morgan('dev')); // Logging

const path = require('path');
// Serve static files from the public/uploads directory
app.use('/uploads', express.static(path.join(__dirname, 'public/uploads')));

// base64 logo data URL වලට + larger payloads for product images
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ extended: true, limit: "50mb" }));

// =============================================
// HEALTH CHECK
// =============================================
app.get("/api/health", async (req, res) => {
  try {
    const pool = require("./db");
    const [rows] = await pool.query("SELECT NOW() as now");
    res.json({
      ok: true,
      dbTime: rows[0].now,
      message: 'Server is running',
      timestamp: new Date().toISOString()
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// =============================================
// EXISTING ROUTES
// =============================================
app.use("/api/auth", authRoutes);
app.use("/api/shop-settings", shopSettingsRoutes);

// Aliases (frontend එකේ pages වෙනස් URL call කරන නිසා)
app.use("/shop-settings", shopSettingsRoutes);
app.use("/auth", authRoutes);

// =============================================
// NEW PRODUCT MANAGEMENT ROUTES
// =============================================
app.use("/api/products", productsRoutes);
app.use("/api/categories", categoriesRoutes);
app.use("/api/brands", brandsRoutes);
app.use("/api/suppliers", suppliersRoutes);
app.use("/api/supplier-bills", supplierBillsRoutes);
app.use("/api/expenses", expensesRoutes);
app.use("/api/cash-flow", cashFlowRoutes);
app.use("/api/notifications", notificationsRoutes);
app.use("/api/customers", customersRoutes);
app.use("/api/sales", salesRoutes);
app.use("/api/product-requests", productRequestsRoutes);
app.use("/api/super-admin", superAdminRoutes);
app.use("/api/marketing", marketingRoutes);
app.use("/api/tax", taxRoutes);
app.use("/api/upload", uploadRoutes);

app.get("/api/test-sales", (req, res) => {
  res.json({ message: "Test Sales Route Works!" });
});

// =============================================
// SERVE FRONTEND (Unified Package)
// =============================================
// Serve static files from the React frontend 'client' directory
app.use(express.static(path.join(__dirname, 'client')));

// The "catchall" handler: for any request that doesn't
// match one above, send back React's index.html file.
app.get('*', (req, res, next) => {
  // If it's a known API or special route, pass to next handlers
  if (req.path.startsWith('/api/') || 
      req.path.startsWith('/auth') || 
      req.path.startsWith('/shop-settings') || 
      req.path.startsWith('/uploads')) {
    return next();
  }
  
  // Otherwise serve the React index.html
  res.sendFile(path.join(__dirname, 'client', 'index.html'));
});

// =============================================
// ERROR HANDLING
// =============================================
// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: 'Route not found'
  });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error('Error:', err);

  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Internal server error',
    error: process.env.NODE_ENV === 'development' ? err : {}
  });
});

// =============================================
// START SERVER
// =============================================
const PORT = process.env.PORT || 8080;
app.listen(PORT, () => {
  console.log(`
╔═══════════════════════════════════════════╗
║   MobileHub Backend API Server           ║
║   Running on: http://localhost:${PORT}      ║
║   Environment: ${process.env.NODE_ENV || 'development'}                  ║
╚═══════════════════════════════════════════╝
  `);

  // Start Services
  const { startScheduler } = require('./services/birthdayScheduler');
  startScheduler();
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (err) => {
  console.error('Unhandled Promise Rejection:', err);
  process.exit(1);
});

module.exports = app;
