const fs = require('fs');
const mysql = require('mysql2/promise');

let pool = null;
let dbReady = false;
let testAdapter = null;

const UNIX_SOCKET_CANDIDATES = [
  '/var/lib/mysql/mysql.sock',
  '/var/run/mysqld/mysqld.sock',
  '/run/mysqld/mysqld.sock',
  '/tmp/mysql.sock'
];

function isConfigured() {
  return Boolean(process.env.DB_HOST && process.env.DB_NAME && process.env.DB_USER);
}

function buildPoolOptions(target) {
  const base = {
    database: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD || '',
    waitForConnections: true,
    connectionLimit: Number.parseInt(process.env.DB_CONNECTION_LIMIT || '10', 10) || 10,
    queueLimit: 0,
    charset: 'utf8mb4',
    enableKeepAlive: true,
    keepAliveInitialDelay: 10000
  };

  if (target.socketPath) {
    return { ...base, socketPath: target.socketPath };
  }

  return {
    ...base,
    host: target.host,
    port: target.port
  };
}

function buildCandidateTargets(configuredHost, port) {
  const targets = [{ label: configuredHost, host: configuredHost, port }];

  // Hostinger/Linux Node 18+ often resolves localhost or local hostnames to ::1 (IPv6),
  // while MySQL grants usually allow 127.0.0.1 or the local Unix socket instead of ::1.
  if (configuredHost !== '127.0.0.1') {
    targets.push({ label: '127.0.0.1', host: '127.0.0.1', port });
  }

  for (const socketPath of UNIX_SOCKET_CANDIDATES) {
    if (fs.existsSync(socketPath)) {
      targets.push({ label: `socket:${socketPath}`, socketPath });
    }
  }

  return targets;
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

  const configuredHost = String(process.env.DB_HOST).trim();
  const port = Number.parseInt(process.env.DB_PORT || '3306', 10) || 3306;
  const targets = buildCandidateTargets(configuredHost, port);
  let lastError = null;

  for (const target of targets) {
    const candidatePool = mysql.createPool(buildPoolOptions(target));
    try {
      const connection = await candidatePool.getConnection();
      await connection.ping();
      connection.release();

      pool = candidatePool;
      dbReady = true;
      console.log(`[DB] Connected to MySQL database (${process.env.DB_NAME}) via ${target.label}.`);
      return true;
    } catch (error) {
      lastError = error;
      console.error(`[DB] MySQL connection error (${target.label}):`, error.message);
      await candidatePool.end().catch(() => {});
    }
  }

  pool = null;
  dbReady = false;
  if (lastError) {
    console.error('[DB] All MySQL connection attempts failed:', lastError.message);
  }
  return false;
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
