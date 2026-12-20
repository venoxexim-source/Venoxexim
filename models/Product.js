const { query } = require('../config/database');

const ALLOWED_SORTS = {
  order: 'p.display_order ASC, p.id ASC',
  name_asc: 'p.name ASC, p.id ASC',
  name_desc: 'p.name DESC, p.id ASC',
  newest: 'p.created_at DESC, p.id DESC'
};

function mapProductRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    category_id: row.category_id,
    categoryId: row.category_id,
    categoryName: row.category_name || '',
    categorySlug: row.category_slug || '',
    name: row.name,
    slug: row.slug,
    image_path: row.image_path,
    image: row.image_path,
    alt_text: row.alt_text || '',
    altText: row.alt_text || row.name,
    display_order: Number(row.display_order || 0),
    displayOrder: Number(row.display_order || 0),
    is_active: Boolean(row.is_active),
    isActive: Boolean(row.is_active),
    created_at: row.created_at,
    updated_at: row.updated_at
  };
}

const Product = {
  async findAll({ includeInactive = true, activeOnlyCategories = false } = {}) {
    const where = [];
    if (!includeInactive) where.push('p.is_active = 1');
    if (activeOnlyCategories) where.push('c.is_active = 1');
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const rows = await query(
      `SELECT p.id, p.category_id, p.name, p.slug, p.image_path, p.alt_text, p.display_order, p.is_active, p.created_at, p.updated_at,
              c.name AS category_name, c.slug AS category_slug
       FROM products p
       INNER JOIN categories c ON c.id = p.category_id
       ${whereSql}
       ORDER BY p.display_order ASC, p.id ASC`
    );
    return rows.map(mapProductRow);
  },

  async findByCategory({ categoryId, includeInactive = false, limit = 10, offset = 0, sort = 'order' }) {
    const orderBy = ALLOWED_SORTS[sort] || ALLOWED_SORTS.order;
    const activeClause = includeInactive ? '' : ' AND p.is_active = 1';
    const safeLimit = Math.max(1, Math.min(100, Number.parseInt(limit, 10) || 10));
    const safeOffset = Math.max(0, Number.parseInt(offset, 10) || 0);

    const rows = await query(
      `SELECT p.id, p.category_id, p.name, p.slug, p.image_path, p.alt_text, p.display_order, p.is_active, p.created_at, p.updated_at,
              c.name AS category_name, c.slug AS category_slug
       FROM products p
       INNER JOIN categories c ON c.id = p.category_id
       WHERE p.category_id = ?${activeClause}
       ORDER BY ${orderBy}
       LIMIT ? OFFSET ?`,
      [Number.parseInt(categoryId, 10), safeLimit, safeOffset]
    );
    return rows.map(mapProductRow);
  },

  async countByCategory({ categoryId, includeInactive = false }) {
    const activeClause = includeInactive ? '' : ' AND is_active = 1';
    const rows = await query(
      `SELECT COUNT(*) AS total FROM products WHERE category_id = ?${activeClause}`,
      [Number.parseInt(categoryId, 10)]
    );
    return Number((rows[0] && rows[0].total) || 0);
  },

  async countAll() {
    const rows = await query('SELECT COUNT(*) AS total FROM products');
    return Number((rows[0] && rows[0].total) || 0);
  },

  async findById(id) {
    const numId = Number.parseInt(id, 10);
    if (!Number.isInteger(numId) || numId <= 0) return null;
    const rows = await query(
      `SELECT p.id, p.category_id, p.name, p.slug, p.image_path, p.alt_text, p.display_order, p.is_active, p.created_at, p.updated_at,
              c.name AS category_name, c.slug AS category_slug
       FROM products p
       INNER JOIN categories c ON c.id = p.category_id
       WHERE p.id = ? LIMIT 1`,
      [numId]
    );
    return mapProductRow(rows[0]);
  },

  async findBySlug(slug, { includeInactive = false } = {}) {
    const clean = String(slug || '').toLowerCase().trim();
    if (!clean) return null;
    const activeClause = includeInactive ? '' : ' AND p.is_active = 1 AND c.is_active = 1';
    const rows = await query(
      `SELECT p.id, p.category_id, p.name, p.slug, p.image_path, p.alt_text, p.display_order, p.is_active, p.created_at, p.updated_at,
              c.name AS category_name, c.slug AS category_slug
       FROM products p
       INNER JOIN categories c ON c.id = p.category_id
       WHERE p.slug = ?${activeClause}
       LIMIT 1`,
      [clean]
    );
    return mapProductRow(rows[0]);
  },

  async findByIdentifier(param) {
    const raw = String(param || '').trim();
    if (!raw) return null;
    if (/^\d+$/.test(raw)) {
      const byId = await Product.findById(raw);
      if (byId && byId.is_active) return byId;
    }
    const lower = raw.toLowerCase();
    const rows = await query(
      `SELECT p.id, p.category_id, p.name, p.slug, p.image_path, p.alt_text, p.display_order, p.is_active, p.created_at, p.updated_at,
              c.name AS category_name, c.slug AS category_slug
       FROM products p
       INNER JOIN categories c ON c.id = p.category_id
       WHERE (p.slug = ? OR LOWER(p.name) = ?) AND p.is_active = 1 AND c.is_active = 1
       LIMIT 1`,
      [lower, lower]
    );
    return mapProductRow(rows[0]);
  },

  async create({ category_id, name, slug, image_path, alt_text = '', display_order = 0, is_active = 1 }) {
    const result = await query(
      'INSERT INTO products (category_id, name, slug, image_path, alt_text, display_order, is_active) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [
        Number.parseInt(category_id, 10),
        name,
        slug,
        image_path,
        alt_text,
        Number(display_order) || 0,
        is_active ? 1 : 0
      ]
    );
    return Product.findById(result.insertId);
  },

  async updateById(id, { category_id, name, slug, image_path, alt_text, display_order, is_active }) {
    const current = await Product.findById(id);
    if (!current) return null;
    await query(
      'UPDATE products SET category_id = ?, name = ?, slug = ?, image_path = ?, alt_text = ?, display_order = ?, is_active = ? WHERE id = ?',
      [
        category_id !== undefined ? Number.parseInt(category_id, 10) : current.category_id,
        name ?? current.name,
        slug ?? current.slug,
        image_path ?? current.image_path,
        alt_text ?? current.alt_text,
        display_order !== undefined ? Number(display_order) || 0 : current.display_order,
        is_active !== undefined ? (is_active ? 1 : 0) : (current.is_active ? 1 : 0),
        current.id
      ]
    );
    return Product.findById(current.id);
  },

  async setActive(id, isActive) {
    const current = await Product.findById(id);
    if (!current) return null;
    await query('UPDATE products SET is_active = ? WHERE id = ?', [isActive ? 1 : 0, current.id]);
    return Product.findById(current.id);
  },

  async deleteById(id) {
    const numId = Number.parseInt(id, 10);
    if (!Number.isInteger(numId) || numId <= 0) return false;
    const result = await query('DELETE FROM products WHERE id = ?', [numId]);
    return result.affectedRows > 0;
  }
};

module.exports = Product;
