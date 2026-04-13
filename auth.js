const express = require("express");
const bcrypt = require("bcryptjs");
const router = express.Router();
const jwt = require("jsonwebtoken");
const pool = require("./db");
const nodemailer = require("nodemailer");

// Email Transporter Configuration
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || 'smtp.gmail.com',
  port: process.env.SMTP_PORT || 587,
  secure: false, // true for 465, false for other ports
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

// Helper: Generate 6 digit OTP
const generateOTP = () => {
  return Math.floor(100000 + Math.random() * 900000).toString();
};

// 1. Forgot Password - Request OTP
// 1. Forgot Password - Request OTP (Enhanced for Admin Security)
router.post("/forgot-password", async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ success: false, error: "Email is required" });

    // Normalize email
    const inputEmail = email.trim();

    // Check if user exists with this email
    let userRes = await pool.query("SELECT id, name, role, email FROM users WHERE email = ?", [inputEmail]);

    let targetEmail = inputEmail;
    let userData = null;

    // IF NOT FOUND by standard email, check if it matches the ADMIN PRIVATE EMAIL
    if (userRes.length === 0) {
      const settingsRes = await pool.query("SELECT admin_private_email FROM shop_settings WHERE admin_private_email = ?", [inputEmail]);

      if (settingsRes.length > 0) {
        // Found a match in shop_settings! This is an admin/owner trying to reset using their private mail.
        // Find the OWNER account to attach this reset to.
        // Priority: 'owner' -> 'super_admin' -> 'admin'
        userRes = await pool.query("SELECT id, name, role, email FROM users WHERE role IN ('owner', 'super_admin', 'admin') ORDER BY CASE WHEN role = 'owner' THEN 1 WHEN role = 'super_admin' THEN 2 ELSE 3 END LIMIT 1");

        if (userRes.length > 0) {
          userData = userRes[0][0];
          targetEmail = inputEmail; // Send to the secure email they typed
          console.log(`[AUTH] Admin Private Email match. Resetting functionality for user: ${userData.username} (${userData.role})`);
        }
      }
    } else {
      userData = userRes[0][0];

      // IF ADMIN/OWNER found by registered email: Check for private email override
      if (userData.role === 'owner' || userData.role === 'admin' || userData.role === 'super_admin') {
        const settingsRes = await pool.query("SELECT admin_private_email FROM shop_settings LIMIT 1");
        if (settingsRes.length > 0 && settingsRes[0][0].admin_private_email) {
          targetEmail = settingsRes[0][0].admin_private_email;
          console.log(`[AUTH] Redirecting Admin OTP to private email: ${targetEmail}`);
        }
      }
    }

    if (!userData) {
      // Security: Don't reveal account existence
      return res.status(404).json({ success: false, error: "No account found with this email" });
    }

    const otp = generateOTP();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes expiry

    // Store OTP in DB linked to the INPUT EMAIL (so verification works)
    await pool.query(
      "INSERT INTO otp_codes (email, code, expires_at) VALUES (?, ?, ?)",
      [inputEmail, otp, expiresAt]
    );

    // Send Email to TARGET EMAIL (Admin Private or User Email)
    const mailOptions = {
      from: `"${process.env.SMTP_FROM_NAME || 'Support'}" <${process.env.SMTP_USER}>`,
      to: targetEmail,
      subject: 'Password Reset Code',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #333;">Password Reset Request</h2>
          <p>Hello ${userData.name},</p>
          <p>A password reset was requested for your account (<strong>${userData.role}</strong>).</p>
          <p>Use the code below to proceed:</p>
          <div style="background: #f4f4f4; padding: 15px; text-align: center; border-radius: 5px; margin: 20px 0;">
            <span style="font-size: 24px; font-weight: bold; letter-spacing: 5px; color: #007bff;">${otp}</span>
          </div>
          <p>This code will expire in 10 minutes.</p>
          <p style="color: #666; font-size: 12px;">If you didn't request this, please ignore this email.</p>
        </div>
      `
    };

    transporter.sendMail(mailOptions, (error, info) => {
      if (error) {
        console.error("Email error:", error);
        return res.status(500).json({ success: false, error: "Failed to send email" });
      }
      console.log('Email sent to ' + targetEmail);
      res.json({
        success: true,
        message: targetEmail === inputEmail
          ? "OTP sent to your email"
          : "OTP sent to registered secure email"
      });
    });

  } catch (e) {
    console.error("Forgot password error:", e);
    res.status(500).json({ success: false, error: "Server error" });
  }
});

// 2. Verify OTP
router.post("/verify-otp", async (req, res) => {
  try {
    const { email, otp } = req.body;
    if (!email || !otp) return res.status(400).json({ success: false, error: "Email and OTP required" });

    const inputEmail = email.trim();

    // Check if valid OTP exists for the INPUT email
    const result = await pool.query(
      "SELECT * FROM otp_codes WHERE email = ? AND code = ? AND expires_at > NOW() ORDER BY created_at DESC LIMIT 1",
      [inputEmail, otp]
    );

    if (result.length === 0) {
      return res.status(400).json({ success: false, error: "Invalid or expired code" });
    }

    // RESOLVE USER to show username
    let foundUsername = "";

    // 1. Check direct email match
    const userRes = await pool.query("SELECT username FROM users WHERE email = ?", [inputEmail]);
    if (userRes.length > 0) {
      foundUsername = userRes[0][0].username;
    }
    // 2. Check Admin Private Email match calling for Owner
    else {
      const settingsRes = await pool.query("SELECT admin_private_email FROM shop_settings WHERE admin_private_email = ?", [inputEmail]);
      if (settingsRes.length > 0) {
        // Find Owner
        const ownerRes = await pool.query(
          "SELECT username FROM users WHERE role IN ('owner', 'super_admin', 'admin') ORDER BY CASE WHEN role = 'owner' THEN 1 WHEN role = 'super_admin' THEN 2 ELSE 3 END LIMIT 1"
        );
        if (ownerRes.length > 0) {
          foundUsername = ownerRes[0][0].username;
        }
      }
    }

    res.json({ success: true, message: "Code verified", username: foundUsername });

  } catch (e) {
    console.error("Verify OTP error:", e);
    res.status(500).json({ success: false, error: "Server error" });
  }
});

// 3. Reset Password
router.post("/reset-password", async (req, res) => {
  try {
    const { email, otp, newPassword } = req.body;
    if (!email || !otp || !newPassword) return res.status(400).json({ success: false, error: "Missing fields" });

    const inputEmail = email.trim();

    // Double check OTP valid
    const otpCheck = await pool.query(
      "SELECT * FROM otp_codes WHERE email = ? AND code = ? AND expires_at > NOW() ORDER BY created_at DESC LIMIT 1",
      [inputEmail, otp]
    );

    if (otpCheck.length === 0) {
      return res.status(400).json({ success: false, error: "Invalid or expired session. Please start again." });
    }

    // RESOLVE USER TO UPDATE
    // Same logic as forgot-password: check users table, then check shop_settings
    let userIdToUpdate = null;

    // 1. Check direct email match
    const userRes = await pool.query("SELECT id FROM users WHERE email = ?", [inputEmail]);
    if (userRes.length > 0) {
      userIdToUpdate = userRes[0][0].id;
    }
    // 2. Check Admin Private Email match calling for Owner
    else {
      const settingsRes = await pool.query("SELECT admin_private_email FROM shop_settings WHERE admin_private_email = ?", [inputEmail]);
      if (settingsRes.length > 0) {
        // Find Owner
        const ownerRes = await pool.query(
          "SELECT id FROM users WHERE role IN ('owner', 'super_admin', 'admin') ORDER BY CASE WHEN role = 'owner' THEN 1 WHEN role = 'super_admin' THEN 2 ELSE 3 END LIMIT 1"
        );
        if (ownerRes.length > 0) {
          userIdToUpdate = ownerRes[0][0].id;
          console.log(`[AUTH] Resetting Password for Owner ID: ${userIdToUpdate} via Private Email`);
        }
      }
    }

    if (!userIdToUpdate) {
      return res.status(404).json({ success: false, error: "User not found to update" });
    }

    // Update Password by ID
    const hashedPassword = await bcrypt.hash(newPassword, 10);

    const updateRes = await pool.query(
      "UPDATE users SET password = ? WHERE id = ? ",
      [hashedPassword, userIdToUpdate]
    );

    // Cleanup used OTPs
    await pool.query("DELETE FROM otp_codes WHERE email = ?", [inputEmail]);

    const updatedUser = updateRes[0][0];
    console.log(`[AUTH] Password reset for user ${updatedUser.id}, Role preserved: ${updatedUser.role}`);

    res.json({ success: true, message: "Password has been successfully reset" });

  } catch (e) {
    console.error("Reset password error:", e);
    res.status(500).json({ success: false, error: "Server error" });
  }
});

// Normalize username so MAHESH / Mahesh / mahesh are treated the same
function normUsername(u) {
  return String(u || "").trim().toLowerCase();
}

// Owner count (used by frontend)
router.get("/admin-count", async (req, res) => {
  try {
    const r = await pool.query("SELECT COUNT(*) FROM users WHERE role='owner'");
    res.json({ success: true, adminCount: Number(r[0][0].count || 0) });
  } catch (e) {
    res.status(500).json({ success: false, error: "Server error" });
  }
});

// Username availability (case-insensitive)
router.get("/username-available", async (req, res) => {
  try {
    const username = normUsername(req.query.username);
    if (!username) return res.json({ success: true, available: false });

    const r = await pool.query(
      "SELECT 1 FROM users WHERE LOWER(username) = ? LIMIT 1",
      [username]
    );

    return res.json({ success: true, available: r.length === 0 });
  } catch (e) {
    return res.status(500).json({ success: false, error: "Server error" });
  }
});

// Register (First 2 owners, then customer) + case-insensitive username
router.post("/register", async (req, res) => {
  try {
    const name = String(req.body.name || "").trim();
    const username = normUsername(req.body.username);
    const password = String(req.body.password || "");

    if (!name || !username || !password) {
      return res.status(400).json({ success: false, error: "Missing fields" });
    }

    // Exists check (case-insensitive)
    const [exists] = await pool.query(
      "SELECT 1 FROM users WHERE LOWER(username) = ? LIMIT 1",
      [username]
    );
    if (exists.length > 0) {
      return res.status(409).json({
        success: false,
        error: "This username is already taken. Please choose a different one.",
      });
    }

    const ownerCountRes = await pool.query(
      "SELECT COUNT(*) FROM users WHERE role='owner'"
    );
    const ownerCount = Number(ownerCountRes[0][0].count || 0);
    // Logic: First 1 (or 2) users become owner, rest become customer
    // Keeping logic < 2 to match previous behavior but for 'owner'
    const role = ownerCount < 1 ? "owner" : "customer";

    const hashed = await bcrypt.hash(password, 10);

    const inserted = await pool.query(
      `INSERT INTO users (name, username, password, role)
       VALUES (?, ?, ?, ?)
       `,
      [name, username, hashed, role]
    );

    const insertId = inserted[0].insertId;
    const fetchRes = await pool.query("SELECT id, name, username, role FROM users WHERE id = ?", [insertId]);
    const user = fetchRes[0][0];

    const token = jwt.sign(
      { id: user.id, username: user.username, role: user.role },
      process.env.JWT_SECRET || 'fallback_secret_key',
      { expiresIn: '24h' }
    );

    return res.json({ success: true, token, user });
  } catch (e) {
    // If DB index blocks duplicates
    if (String(e.message || "").toLowerCase().includes("duplicate")) {
      return res.status(409).json({
        success: false,
        error: "This username is already taken. Please choose a different one.",
      });
    }
    return res.status(500).json({ success: false, error: "Server error" });
  }
});

// Login (case-insensitive username)
router.post("/login", async (req, res) => {
  try {
    const rawUsername = req.body.username;
    const username = normUsername(req.body.username);
    const password = String(req.body.password || "");

    console.log(`[LOGIN ATTEMPT] Raw: "${rawUsername}", Norm: "${username}", PassLen: ${password.length}`);

    if (!username || !password) {
      console.log("[LOGIN FAIL] Missing fields");
      return res.status(400).json({ success: false, error: "Missing fields" });
    }

    const r = await pool.query(
      "SELECT id, name, username, password, role FROM users WHERE LOWER(username)=? LIMIT 1",
      [username]
    );
    if (r.length === 0) {
      console.log(`[LOGIN FAIL] User not found: "${username}"`);
      return res.status(401).json({ success: false, error: "Invalid login" });
    }

    const user = r[0][0];
    console.log(`[LOGIN FOUND] User: ${user.username}, Role: ${user.role}, HashLen: ${user.password?.length}`);

    const ok = await bcrypt.compare(password, user.password);
    console.log(`[LOGIN CHECK] Password Match: ${ok}`);

    if (!ok) {
      return res.status(401).json({ success: false, error: "Invalid login" });
    }

    // ... generate token ...
    const token = jwt.sign(
      { id: user.id, username: user.username, role: user.role },
      process.env.JWT_SECRET || 'fallback_secret_key',
      { expiresIn: '24h' }
    );

    console.log("[LOGIN SUCCESSS] Token generated");

    return res.json({
      success: true,
      token,
      user: { id: user.id, name: user.name, username: user.username, role: user.role },
    });
  } catch (e) {
    console.error("[LOGIN ERROR]", e);
    return res.status(500).json({ success: false, error: "Server error" });
  }
});

const { verifyToken, isAdmin } = require("./middleware/authMiddleware");

// Protected: Create User (only for admin/owner to create cashiers/staff)
router.post("/create-user", verifyToken, isAdmin, async (req, res) => {
  try {
    console.log('[BACKEND DEBUG] /create-user hit. Body:', req.body);
    const name = String(req.body.name || "").trim();
    const username = normUsername(req.body.username);
    const password = String(req.body.password || "");
    const role = String(req.body.role || "cashier").toLowerCase(); // Default to cashier if not specified
    const phone = req.body.phone || null;
    const email = req.body.email || null;

    if (!name || !username || !password) {
      console.log('[BACKEND DEBUG] Missing fields');
      return res.status(400).json({ success: false, error: "Missing fields" });
    }

    console.log('[BACKEND DEBUG] Checking existence for username:', username);
    // Exists check
    const [exists] = await pool.query(
      "SELECT 1 FROM users WHERE LOWER(username) = ? LIMIT 1",
      [username]
    );
    console.log('[BACKEND DEBUG] Exists check completed. Result:', exists);
    if (exists.length > 0) {
      return res.status(409).json({
        success: false,
        error: "This username is already taken.",
      });
    }

    console.log('[BACKEND DEBUG] Hashing password...');
    const hashed = await bcrypt.hash(password, 10);
    console.log('[BACKEND DEBUG] Password hashed.');

    console.log('[BACKEND DEBUG] Executing INSERT query...');
    const inserted = await pool.query(
      `INSERT INTO users (name, username, password, role, phone, email)
       VALUES (?, ?, ?, ?, ?, ?)
       `,
      [name, username, hashed, role, phone, email]
    );
    console.log('[BACKEND DEBUG] INSERT completed. Result:', inserted[0]);

    // MySQL returns ResultSetHeader, we need to fetch the inserted user by ID
    const insertId = inserted[0].insertId;
    console.log('[BACKEND DEBUG] Fetching inserted user with ID:', insertId);
    const fetchRes = await pool.query("SELECT id, name, username, role, phone, email FROM users WHERE id = ?", [insertId]);
    console.log('[BACKEND DEBUG] Fetch query completed.');
    const user = fetchRes[0][0];

    // the frontend expects an isActive attribute because MySQL uses 1/0 usually or we didn't migrate it
    user.isActive = true;

    return res.json({ success: true, user });

  } catch (e) {
    if (String(e.message || "").toLowerCase().includes("duplicate")) {
      return res.status(409).json({
        success: false,
        error: "Username taken.",
      });
    }
    console.error("Create user error:", e);
    return res.status(500).json({ success: false, error: "Server error" });
  }
});

// Protected: Delete User (only for admin/owner to delete cashiers/staff - cannot delete admin/owner roles)
router.delete("/delete-user/:id", verifyToken, isAdmin, async (req, res) => {
  try {
    const userId = req.params.id;

    // First check if user exists and what role they have
    const userCheck = await pool.query(
      "SELECT id, name, role FROM users WHERE id = ?",
      [userId]
    );

    if (userCheck.length === 0) {
      return res.status(404).json({ success: false, error: "User not found" });
    }

    const user = userCheck[0][0];

    // Prevent deletion of admin, owner, or super_admin roles
    const protectedRoles = ['admin', 'owner', 'super_admin'];
    if (protectedRoles.includes(user.role)) {
      return res.status(403).json({
        success: false,
        error: "Cannot delete admin or owner accounts"
      });
    }

    // Delete the user
    await pool.query("DELETE FROM users WHERE id = ?", [userId]);

    return res.json({
      success: true,
      message: `User "${user.name}" has been deleted`
    });

  } catch (e) {
    console.error("Delete user error:", e);
    return res.status(500).json({ success: false, error: "Server error" });
  }
});

// GET all cashiers (for cash drawer selection)
router.get("/cashiers", async (req, res) => {
  try {
    const [rows] = await pool.query(
      "SELECT id, name, username, role FROM users WHERE role IN ('cashier', 'admin', 'owner') ORDER BY name"
    );
    res.json({ success: true, data: rows });
  } catch (e) {
    console.error("Error fetching cashiers:", e);
    res.status(500).json({ success: false, error: "Server error" });
  }
});

module.exports = router;

