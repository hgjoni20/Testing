const fs = require('fs');
const path = require('path');
const express = require('express');
const sqlite3 = require('sqlite3').verbose();

const app = express();
const PORT = Number(process.env.PORT || 3000);
const rawDbPath = process.env.DB_PATH || process.env.SQLITE_PATH || './test.db';
const dbPath = path.isAbsolute(rawDbPath) ? rawDbPath : path.resolve(process.cwd(), rawDbPath);

let dbStatus = {
  connected: false,
  message: 'Nuk u lidh me db',
  dbPath
};

let db = null;

function initDatabase() {
  try {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  } catch (_) {}

  db = new sqlite3.Database(dbPath, (err) => {
    if (err) {
      dbStatus = {
        connected: false,
        message: 'Nuk u lidh me db',
        dbPath,
        error: err.message
      };
      console.error('[DB ERROR]', err.message);
      return;
    }

    db.serialize(() => {
      db.run(
        `CREATE TABLE IF NOT EXISTS ping_logs (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          note TEXT NOT NULL,
          created_at TEXT DEFAULT CURRENT_TIMESTAMP
        )`,
        (createErr) => {
          if (createErr) {
            dbStatus = {
              connected: false,
              message: 'Nuk u lidh me db',
              dbPath,
              error: createErr.message
            };
            console.error('[DB TABLE ERROR]', createErr.message);
            return;
          }

          dbStatus = {
            connected: true,
            message: 'U lidh me db',
            dbPath
          };
          console.log('[DB OK] Connected to:', dbPath);
        }
      );
    });
  });
}

initDatabase();

app.get('/', (req, res) => {
  res.json({
    ok: dbStatus.connected,
    status: dbStatus.message,
    dbPath: dbStatus.dbPath,
    envDbPath: process.env.DB_PATH || null,
    envSqlitePath: process.env.SQLITE_PATH || null,
    error: dbStatus.error || null
  });
});

app.get('/db-test', (req, res) => {
  if (!db || !dbStatus.connected) {
    return res.status(500).json({
      ok: false,
      status: 'Nuk u lidh me db',
      dbPath,
      error: dbStatus.error || 'Database handle is not ready'
    });
  }

  db.run('INSERT INTO ping_logs (note) VALUES (?)', ['test-from-hostshell'], function (insertErr) {
    if (insertErr) {
      return res.status(500).json({
        ok: false,
        status: 'Nuk u lidh me db',
        dbPath,
        error: insertErr.message
      });
    }

    db.get('SELECT COUNT(*) AS total FROM ping_logs', (selectErr, row) => {
      if (selectErr) {
        return res.status(500).json({
          ok: false,
          status: 'Nuk u lidh me db',
          dbPath,
          error: selectErr.message
        });
      }

      res.json({
        ok: true,
        status: 'U lidh me db',
        dbPath,
        insertedId: this.lastID,
        totalRows: row.total
      });
    });
  });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Test server listening on port ${PORT} with DB_PATH=${dbPath}`);
});
