const mysql = require('mysql2/promise');

let pool = null;
let dbReady = false;
let testAdapter = null;

function isConfigured() {
  return Boolean(process.env.DB_HOST && process.env.DB_NAME && process.env.DB_USER);
}

/**
 * Initializes the MySQL connection pool using environment variables
 * compatible with Hostinger MySQL hosting.
 */
async function connectDatabase() {
  if (testAdapter) {
    dbReady = true;
    return true;
  }

  if (!isConfigured()) {
    console.warn('[DB] MySQL credentials (DB_HOST, DB_NAME, DB_USER) are not configured.');
    dbReady = false;
    return false;
  }

  if (pool && dbReady) {
    return true;
  }

  try {
    pool = mysql.createPool({
      host: process.env.DB_HOST,
      port: Number.parseInt(process.env.DB_PORT || '3306', 10) || 3306,
      database: process.env.DB_NAME,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD || '',
      waitForConnections: true,
      connectionLimit: Number.parseInt(process.env.DB_CONNECTION_LIMIT || '10', 10) || 10,
      queueLimit: 0,
      charset: 'utf8mb4',
      enableKeepAlive: true,
      keepAliveInitialDelay: 10000
    });

    const connection = await pool.getConnection();
    await connection.ping();
    connection.release();

    dbReady = true;
    console.log(`[DB] Connected to MySQL database (${process.env.DB_NAME}) successfully.`);
    return true;
  } catch (error) {
    console.error('[DB] MySQL connection error:', error.message);
    dbReady = false;
    return false;
  }
}

function isDatabaseReady() {
  return Boolean(testAdapter ? dbReady : (pool && dbReady));
}

function getPool() {
  return pool;
}

/**
 * Executes a parameterized SQL statement against the active MySQL pool.
 */
async function query(sql, params = []) {
  if (testAdapter) {
    return testAdapter.query(sql, params);
  }
  if (!pool) {
    throw new Error('MySQL connection pool is not initialized.');
  }
  const [rows] = await pool.execute(sql, params);
  return rows;
}

async function closeDatabase() {
  dbReady = false;
  if (pool) {
    await pool.end();
    pool = null;
  }
}

/**
 * Test-only hook allowing the automated test suite to inject an in-memory SQL mock
 * without requiring an external MySQL daemon. Rejected outside test mode.
 */
function setDatabaseAdapter(adapter) {
  if (process.env.NODE_ENV !== 'test') {
    throw new Error('setDatabaseAdapter is only available in test mode.');
  }
  testAdapter = adapter;
  dbReady = Boolean(adapter);
}

module.exports = {
  connectDatabase,
  isDatabaseReady,
  getPool,
  query,
  closeDatabase,
  setDatabaseAdapter
};
