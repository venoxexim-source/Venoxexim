const { query } = require('../config/database');

function mapCategoryRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description || '',
    image_path: row.image_path,
    image: row.image_path,
    display_order: Number(row.display_order || 0),
    displayOrder: Number(row.display_order || 0),
    is_active: Boolean(row.is_active),
    isActive: Boolean(row.is_active),
    created_at: row.created_at,
    updated_at: row.updated_at
  };
}

const Category = {
  async findAll({ includeInactive = false } = {}) {
    const sql = includeInactive
      ? 'SELECT id, name, slug, description, image_path, display_order, is_active, created_at, updated_at FROM categories ORDER BY display_order ASC, id ASC'
      : 'SELECT id, name, slug, description, image_path, display_order, is_active, created_at, updated_at FROM categories WHERE is_active = 1 ORDER BY display_order ASC, id ASC';
    const rows = await query(sql);
    return rows.map(mapCategoryRow);
  },

  async findById(id) {
    const numId = Number.parseInt(id, 10);
    if (!Number.isInteger(numId) || numId <= 0) return null;
    const rows = await query(
      'SELECT id, name, slug, description, image_path, display_order, is_active, created_at, updated_at FROM categories WHERE id = ? LIMIT 1',
      [numId]
    );
    return mapCategoryRow(rows[0]);
  },

  async findBySlug(slug, { includeInactive = false } = {}) {
    const clean = String(slug || '').toLowerCase().trim();
    if (!clean) return null;
    const sql = includeInactive
      ? 'SELECT id, name, slug, description, image_path, display_order, is_active, created_at, updated_at FROM categories WHERE slug = ? LIMIT 1'
      : 'SELECT id, name, slug, description, image_path, display_order, is_active, created_at, updated_at FROM categories WHERE slug = ? AND is_active = 1 LIMIT 1';
    const rows = await query(sql, [clean]);
    return mapCategoryRow(rows[0]);
  },

  async findByIdentifier(param, { includeInactive = false } = {}) {
    const raw = String(param || '').trim();
    if (!raw) return null;
    const numId = /^\d+$/.test(raw) ? Number.parseInt(raw, 10) : null;
    if (numId) {
      const byId = await Category.findById(numId);
      if (byId && (includeInactive || byId.is_active)) return byId;
    }
    const lower = raw.toLowerCase();
    const activeClause = includeInactive ? '' : ' AND is_active = 1';
    const rows = await query(
      `SELECT id, name, slug, description, image_path, display_order, is_active, created_at, updated_at FROM categories WHERE (slug = ? OR LOWER(name) = ?)${activeClause} LIMIT 1`,
      [lower, lower]
    );
    return mapCategoryRow(rows[0]);
  },

  async countAll() {
    const rows = await query('SELECT COUNT(*) AS total FROM categories');
    return Number((rows[0] && rows[0].total) || 0);
  },

  async countProducts(categoryId) {
    const rows = await query('SELECT COUNT(*) AS total FROM products WHERE category_id = ?', [
      Number.parseInt(categoryId, 10)
    ]);
    return Number((rows[0] && rows[0].total) || 0);
  },

  async create({ name, slug, description = '', image_path = '/images/products/placeholder-agri.svg', display_order = 0, is_active = 1 }) {
    const result = await query(
      'INSERT INTO categories (name, slug, description, image_path, display_order, is_active) VALUES (?, ?, ?, ?, ?, ?)',
      [name, slug, description, image_path, Number(display_order) || 0, is_active ? 1 : 0]
    );
    return Category.findById(result.insertId);
  },

  async updateById(id, { name, slug, description, image_path, display_order, is_active }) {
    const current = await Category.findById(id);
    if (!current) return null;
    await query(
      'UPDATE categories SET name = ?, slug = ?, description = ?, image_path = ?, display_order = ?, is_active = ? WHERE id = ?',
      [
        name ?? current.name,
        slug ?? current.slug,
        description ?? current.description,
        image_path ?? current.image_path,
        display_order !== undefined ? Number(display_order) || 0 : current.display_order,
        is_active !== undefined ? (is_active ? 1 : 0) : (current.is_active ? 1 : 0),
        current.id
      ]
    );
    return Category.findById(current.id);
  },

  async setActive(id, isActive) {
    const current = await Category.findById(id);
    if (!current) return null;
    await query('UPDATE categories SET is_active = ? WHERE id = ?', [isActive ? 1 : 0, current.id]);
    return Category.findById(current.id);
  },

  async deleteById(id) {
    const numId = Number.parseInt(id, 10);
    if (!Number.isInteger(numId) || numId <= 0) return false;
    const result = await query('DELETE FROM categories WHERE id = ?', [numId]);
    return result.affectedRows > 0;
  }
};

module.exports = Category;
