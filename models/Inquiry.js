const { query } = require('../config/database');

function mapInquiryRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    inquiry_ref: row.inquiry_ref,
    inquiryRef: row.inquiry_ref,
    category_id: row.category_id,
    product_id: row.product_id,
    full_name: row.full_name,
    fullName: row.full_name,
    phone_whatsapp: row.phone_whatsapp || '',
    phoneWhatsapp: row.phone_whatsapp || '',
    email: row.email,
    country: row.country,
    company_name: row.company_name || '',
    companyName: row.company_name || '',
    quantity: row.quantity || '',
    requiredQuantity: row.quantity || '',
    delivery_port: row.delivery_port || '',
    deliveryPort: row.delivery_port || '',
    product: row.product_name || '',
    productCategory: row.category_name || '',
    message: row.message,
    inquiry_type: row.inquiry_type || 'General Inquiry',
    inquiryType: row.inquiry_type || 'General Inquiry',
    inquiry_source: row.inquiry_source || 'contact-page',
    inquirySource: row.inquiry_source || 'contact-page',
    status: row.status || 'New',
    admin_notes: row.admin_notes || '',
    adminNotes: row.admin_notes || '',
    email_sent: Boolean(row.email_sent),
    emailSent: Boolean(row.email_sent),
    email_status: row.email_status || 'Pending',
    emailStatus: row.email_status || 'Pending',
    email_error: row.email_error || '',
    emailError: row.email_error || '',
    emailLastAttemptAt: row.email_last_attempt_at,
    created_at: row.created_at,
    createdAt: row.created_at
  };
}

const Inquiry = {
  async create(data) {
    const result = await query(
      `INSERT INTO inquiries
        (inquiry_ref, category_id, product_id, full_name, phone_whatsapp, email, country, company_name, quantity, delivery_port, message, inquiry_type, inquiry_source, status, email_sent, email_status, submission_hash, ip_hash)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        data.inquiryRef || null,
        data.categoryId ? Number.parseInt(data.categoryId, 10) : null,
        data.productId ? Number.parseInt(data.productId, 10) : null,
        data.fullName,
        data.phoneWhatsapp || '',
        data.email,
        data.country,
        data.companyName || '',
        data.requiredQuantity || '',
        data.deliveryPort || '',
        data.message,
        data.inquiryType || 'General Inquiry',
        data.inquirySource || 'contact-page',
        data.status || 'New',
        data.emailSent ? 1 : 0,
        data.emailStatus || 'Pending',
        data.submissionHash || null,
        data.ipHash || null
      ]
    );
    return Inquiry.findById(result.insertId);
  },

  async findById(id) {
    const numId = Number.parseInt(id, 10);
    if (!Number.isInteger(numId) || numId <= 0) return null;
    const rows = await query(
      `SELECT i.*, c.name AS category_name, p.name AS product_name
       FROM inquiries i
       LEFT JOIN categories c ON c.id = i.category_id
       LEFT JOIN products p ON p.id = i.product_id
       WHERE i.id = ? LIMIT 1`,
      [numId]
    );
    return mapInquiryRow(rows[0]);
  },

  async findDuplicate(submissionHash, sinceDate) {
    if (!submissionHash) return null;
    const rows = await query(
      `SELECT i.*, c.name AS category_name, p.name AS product_name
       FROM inquiries i
       LEFT JOIN categories c ON c.id = i.category_id
       LEFT JOIN products p ON p.id = i.product_id
       WHERE i.submission_hash = ? AND i.created_at >= ?
       ORDER BY i.id DESC LIMIT 1`,
      [submissionHash, sinceDate]
    );
    return mapInquiryRow(rows[0]);
  },

  async findFiltered({ status = '', inquiryType = '', country = '', product = '', q = '' } = {}) {
    const where = [];
    const params = [];

    if (status) {
      where.push('i.status = ?');
      params.push(status);
    }
    if (inquiryType) {
      where.push('i.inquiry_type = ?');
      params.push(inquiryType);
    }
    if (country) {
      where.push('LOWER(i.country) = LOWER(?)');
      params.push(country);
    }
    if (product) {
      where.push('p.name LIKE ?');
      params.push(`%${product}%`);
    }
    if (q) {
      const like = `%${q}%`;
      where.push('(i.inquiry_ref LIKE ? OR i.full_name LIKE ? OR i.company_name LIKE ? OR i.email LIKE ? OR i.country LIKE ? OR p.name LIKE ? OR i.message LIKE ?)');
      params.push(like, like, like, like, like, like, like);
    }

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const rows = await query(
      `SELECT i.*, c.name AS category_name, p.name AS product_name
       FROM inquiries i
       LEFT JOIN categories c ON c.id = i.category_id
       LEFT JOIN products p ON p.id = i.product_id
       ${whereSql}
       ORDER BY i.created_at DESC, i.id DESC`,
      params
    );
    return rows.map(mapInquiryRow);
  },

  async findRecent(limit = 8) {
    const rows = await query(
      `SELECT i.*, c.name AS category_name, p.name AS product_name
       FROM inquiries i
       LEFT JOIN categories c ON c.id = i.category_id
       LEFT JOIN products p ON p.id = i.product_id
       ORDER BY i.created_at DESC, i.id DESC
       LIMIT ?`,
      [Math.max(1, Number.parseInt(limit, 10) || 8)]
    );
    return rows.map(mapInquiryRow);
  },

  async countAll() {
    const rows = await query('SELECT COUNT(*) AS total FROM inquiries');
    return Number((rows[0] && rows[0].total) || 0);
  },

  async countByStatus(status) {
    const rows = await query('SELECT COUNT(*) AS total FROM inquiries WHERE status = ?', [status]);
    return Number((rows[0] && rows[0].total) || 0);
  },

  async distinctCountries() {
    const rows = await query('SELECT DISTINCT country FROM inquiries WHERE country IS NOT NULL AND country <> "" ORDER BY country ASC');
    return rows.map((r) => r.country);
  },

  async updateStatusAndNotes(id, status, adminNotes) {
    await query('UPDATE inquiries SET status = ?, admin_notes = ? WHERE id = ?', [
      status,
      adminNotes || '',
      Number.parseInt(id, 10)
    ]);
    return Inquiry.findById(id);
  },

  async updateEmailStatus(id, { emailSent, emailStatus, emailError = '', emailLastAttemptAt = new Date() }) {
    await query(
      'UPDATE inquiries SET email_sent = ?, email_status = ?, email_error = ?, email_last_attempt_at = ? WHERE id = ?',
      [emailSent ? 1 : 0, emailStatus, emailError, emailLastAttemptAt, Number.parseInt(id, 10)]
    );
    return Inquiry.findById(id);
  }
};

module.exports = Inquiry;
