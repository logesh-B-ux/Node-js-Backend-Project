// controllers/authController.js
const db = require('../config/db');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'fallback_secret_change_this';
const JWT_EXPIRES = '7d';

// POST /api/auth/register
async function register(req, res) {
  const { name, email, phone, password, role = 'citizen' } = req.body;
  if (!name || !email || !password) {
    return res.status(400).json({ success: false, message: 'name, email and password are required' });
  }

  try {
    const [existing] = await db.execute('SELECT id FROM users WHERE email = ?', [email]);
    if (existing.length) return res.status(409).json({ success: false, message: 'Email already registered' });

    const hash = await bcrypt.hash(password, 10);
    const [result] = await db.execute(
      'INSERT INTO users (name, email, phone, password_hash, role) VALUES (?, ?, ?, ?, ?)',
      [name, email, phone || null, hash, role === 'admin' ? 'citizen' : role] // prevent self-admin
    );

    const token = jwt.sign({ id: result.insertId, email, role: 'citizen' }, JWT_SECRET, { expiresIn: JWT_EXPIRES });
    res.status(201).json({ success: true, message: 'Registered successfully', token });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Registration failed', error: error.message });
  }
}

// POST /api/auth/login
async function login(req, res) {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ success: false, message: 'email and password are required' });
  }

  try {
    const [users] = await db.execute('SELECT * FROM users WHERE email = ?', [email]);
    if (!users.length) return res.status(401).json({ success: false, message: 'Invalid credentials' });

    const user = users[0];
    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) return res.status(401).json({ success: false, message: 'Invalid credentials' });

    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role },
      JWT_SECRET,
      { expiresIn: JWT_EXPIRES }
    );

    res.json({
      success: true,
      message: 'Login successful',
      token,
      user: { id: user.id, name: user.name, email: user.email, role: user.role, phone: user.phone },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Login failed', error: error.message });
  }
}

// GET /api/auth/profile
async function getProfile(req, res) {
  try {
    const [users] = await db.execute(
      'SELECT id, name, email, phone, role, is_subscribed_email, is_subscribed_sms, created_at FROM users WHERE id = ?',
      [req.user.id]
    );
    if (!users.length) return res.status(404).json({ success: false, message: 'User not found' });
    res.json({ success: true, data: users[0] });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error fetching profile', error: error.message });
  }
}

// PUT /api/auth/profile  — update notification preferences
async function updateProfile(req, res) {
  const { name, phone, is_subscribed_email, is_subscribed_sms } = req.body;
  try {
    await db.execute(
      'UPDATE users SET name=?, phone=?, is_subscribed_email=?, is_subscribed_sms=? WHERE id=?',
      [name, phone, is_subscribed_email ? 1 : 0, is_subscribed_sms ? 1 : 0, req.user.id]
    );
    res.json({ success: true, message: 'Profile updated' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Update failed', error: error.message });
  }
}

// GET /api/auth/users  — admin only
async function getAllUsers(req, res) {
  try {
    const [users] = await db.execute(
      'SELECT id, name, email, phone, role, is_subscribed_email, is_subscribed_sms, created_at FROM users ORDER BY created_at DESC'
    );
    res.json({ success: true, count: users.length, data: users });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Database error', error: error.message });
  }
}

module.exports = { register, login, getProfile, updateProfile, getAllUsers };
