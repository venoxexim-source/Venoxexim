const bcrypt = require('bcryptjs');
const { query } = require('../config/database');

function mapAdminPublic(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    username: row.name,
    email: row.email,
    role: row.role || 'superadmin',
    isActive: Boolean(row.is_active),
    lastLoginAt: row.last_login_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

const Admin = {
  async findByEmail(email, { includeInactive = false } = {}) {
    const clean = String(email || '').toLowerCase().trim();
    if (!clean) return null;
    const activeClause = includeInactive ? '' : ' AND is_active = 1';
    const rows = await query(
      `SELECT id, name, email, password_hash, role, is_active, last_login_at, created_at, updated_at FROM admin_users WHERE email = ?${activeClause} LIMIT 1`,
      [clean]
    );
    const row = rows[0];
    if (!row) return null;
    return {
      ...mapAdminPublic(row),
      passwordHash: row.password_hash
    };
  },

  async findById(id) {
    const numId = Number.parseInt(id, 10);
    if (!Number.isInteger(numId) || numId <= 0) return null;
    const rows = await query(
      'SELECT id, name, email, role, is_active, last_login_at, created_at, updated_at FROM admin_users WHERE id = ? LIMIT 1',
      [numId]
    );
    return mapAdminPublic(rows[0]);
  },

  async findByIdWithHash(id) {
    const numId = Number.parseInt(id, 10);
    if (!Number.isInteger(numId) || numId <= 0) return null;
    const rows = await query(
      'SELECT id, name, email, password_hash, role, is_active, last_login_at, created_at, updated_at FROM admin_users WHERE id = ? LIMIT 1',
      [numId]
    );
    const row = rows[0];
    if (!row) return null;
    return {
      ...mapAdminPublic(row),
      passwordHash: row.password_hash
    };
  },

  async findAll() {
    const rows = await query(
      'SELECT id, name, email, role, is_active, last_login_at, created_at, updated_at FROM admin_users ORDER BY id ASC'
    );
    return rows.map(mapAdminPublic);
  },

  async create({ name = 'VENOX EXIM Admin', email, password, role = 'superadmin' }) {
    const cleanEmail = String(email || '').toLowerCase().trim();
    const passwordHash = await Admin.hashPassword(password);
    const result = await query(
      'INSERT INTO admin_users (name, email, password_hash, role, is_active) VALUES (?, ?, ?, ?, 1)',
      [name, cleanEmail, passwordHash, role]
    );
    return Admin.findById(result.insertId);
  },

  async updateProfile(id, { name, email }) {
    const numId = Number.parseInt(id, 10);
    await query('UPDATE admin_users SET name = ?, email = ? WHERE id = ?', [
      String(name || '').trim(),
      String(email || '').toLowerCase().trim(),
      numId
    ]);
    return Admin.findById(numId);
  },

  async updatePassword(id, newPlainPassword) {
    const numId = Number.parseInt(id, 10);
    const hash = await Admin.hashPassword(newPlainPassword);
    await query('UPDATE admin_users SET password_hash = ? WHERE id = ?', [hash, numId]);
    return true;
  },

  async setActive(id, isActive) {
    const numId = Number.parseInt(id, 10);
    await query('UPDATE admin_users SET is_active = ? WHERE id = ?', [isActive ? 1 : 0, numId]);
    return Admin.findById(numId);
  },

  async deleteById(id) {
    const numId = Number.parseInt(id, 10);
    if (!Number.isInteger(numId) || numId <= 0) return false;
    const result = await query('DELETE FROM admin_users WHERE id = ?', [numId]);
    return result.affectedRows > 0;
  },

  async verifyPassword(plainPassword, passwordHash) {
    return bcrypt.compare(String(plainPassword || ''), String(passwordHash || ''));
  },

  async hashPassword(plainPassword) {
    return bcrypt.hash(String(plainPassword || ''), 12);
  },

  async updateLastLogin(id) {
    await query('UPDATE admin_users SET last_login_at = ? WHERE id = ?', [
      new Date(),
      Number.parseInt(id, 10)
    ]);
  }
};

module.exports = Admin;
