const pool = require('./db');
const fs = require('fs');

async function get() {
  const [tables] = await pool.query('SHOW TABLES');
  let pgSql = '-- PostgreSQL Full Schema generated from MySQL \\n\n';
  pgSql += 'CREATE DATABASE mpos_db;\n\n';
  pgSql += '-- RUN THIS AFTER CONNECTING TO mpos_db\n\n';
  
  for(let t of tables) {
    const tableName = Object.values(t)[0];
    const [ct] = await pool.query('SHOW CREATE TABLE `' + tableName + '`');
    let mysqlCreate = ct[0]['Create Table'];
    
    // Parse the mysqlCreate to generate valid Postgres
    let pgCreate = mysqlCreate
      .replace(/CREATE TABLE `([^`]+)`/g, 'CREATE TABLE IF NOT EXISTS "$1"')
      .replace(/`([^`]+)`/g, '"$1"')
      .replace(/int\([0-9]+\)/g, 'INTEGER')
      .replace(/int /gi, 'INTEGER ')
      .replace(/int,/gi, 'INTEGER,')
      .replace(/tinyint\(1\)/gi, 'BOOLEAN')
      .replace(/tinyint\([0-9]+\)/gi, 'INTEGER')
      .replace(/bigint/gi, 'BIGINT')
      .replace(/ unsigned/gi, '')
      .replace(/ AUTO_INCREMENT/gi, '')
      .replace(/"id" INTEGER NOT NULL/g, '"id" SERIAL')
      .replace(/"id" BIGINT NOT NULL/g, '"id" BIGSERIAL')
      .replace(/"id" INTEGER PRIMARY KEY/g, '"id" SERIAL PRIMARY KEY')
      .replace(/COLLATE utf8mb4_general_ci /g, '')
      .replace(/COLLATE utf8mb4_0900_ai_ci /g, '')
      .replace(/CHARACTER SET utf8mb4 /g, '')
      .replace(/DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP/g, 'DEFAULT CURRENT_TIMESTAMP')
      .replace(/datetime/g, 'TIMESTAMP')
      .replace(/longtext/gi, 'TEXT')
      .replace(/enum\([^)]+\)/gi, 'VARCHAR')
      .replace(/json/gi, 'JSONB')
      .replace(/ COMMENT '[^']+'/g, '')
      .replace(/ COLLATE utf8mb4_bin/g, '')
      .replace(/ COLLATE utf8mb4_general_ci/g, '')
      .replace(/ COLLATE utf8mb4_0900_ai_ci/g, '');
      
    // Handle primary and unique keys
    pgCreate = pgCreate.replace(/,\n\s*KEY "[^"]+" \([^)]+\)/g, '');
    pgCreate = pgCreate.replace(/,\n\s*CONSTRAINT "[^"]+" FOREIGN KEY \([^)]+\) REFERENCES "[^"]+" \([^)]+\)( ON DELETE (CASCADE|SET NULL|RESTRICT))?( ON UPDATE (CASCADE|SET NULL|RESTRICT))?/g, (match) => { return match; }); // keep foreign keys
    pgCreate = pgCreate.replace(/,\n\s*UNIQUE KEY "[^"]+" \(([^)]+)\)/g, ',\n  UNIQUE($1)');
    pgCreate = pgCreate.replace(/\) ENGINE=InnoDB.*$/g, ');');
    
    pgSql += pgCreate + '\n\n';
  }
  
  // Now add user inserts
  const [userRows] = await pool.query('SELECT * FROM users');
  pgSql += '-- INSERTING USERS\n';
  let userStrs = [];
  for(let r of userRows) {
    const esc = (v) => v ? "'" + v.replace(/'/g, "''") + "'" : 'NULL';
    let birthday = r.birthday ? "'" + r.birthday.toISOString().split('T')[0] + "'" : 'NULL';
    if(r.birthday === '0000-00-00') birthday = 'NULL';
    userStrs.push(`(${r.id}, ${esc(r.name)}, ${esc(r.username)}, ${esc(r.password)}, ${esc(r.role || 'user')}, ${esc(r.phone)}, ${esc(r.email)}, ${birthday})`);
  }
  
  if (userStrs.length > 0) {
    pgSql += 'INSERT INTO "users" ("id", "name", "username", "password", "role", "phone", "email", "birthday") VALUES\n';
    pgSql += userStrs.join(',\n') + ';\n';
    const maxId = Math.max(...userRows.map(r => r.id), 0);
    pgSql += `SELECT setval('users_id_seq', ${maxId > 0 ? maxId : 1}, true);\n\n`;
  }
  
  fs.writeFileSync('C:/Users/Mahesh/Desktop/billing22/billing/5p2/backend/mpos_pg_schema.sql', pgSql);
  console.log('Schema generated at mpos_pg_schema.sql');
  process.exit(0);
}

get().catch(e => {console.error(e); process.exit(1);});
