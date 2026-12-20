const { query } = require('../config/database');

const SiteSetting = {
  async getMain() {
    const rows = await query(
      'SELECT id, setting_key, config_json, updated_at FROM site_settings WHERE setting_key = ? LIMIT 1',
      ['main']
    );
    if (!rows[0] || !rows[0].config_json) return null;
    try {
      return JSON.parse(rows[0].config_json);
    } catch (e) {
      return null;
    }
  },

  async upsertMain(configObj) {
    const serialized = JSON.stringify(configObj);
    await query(
      `INSERT INTO site_settings (setting_key, config_json)
       VALUES (?, ?)
       ON DUPLICATE KEY UPDATE config_json = VALUES(config_json)`,
      ['main', serialized]
    );
    return configObj;
  }
};

module.exports = SiteSetting;
