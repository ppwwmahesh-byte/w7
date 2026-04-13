const { Pool } = require('pg');
require('dotenv').config();

// Create Postgres pool using .env variables or DATABASE_URL
const poolConfig = process.env.DATABASE_URL 
  ? { 
      connectionString: process.env.DATABASE_URL,
      ssl: { rejectUnauthorized: false } // Required for cluster connections (Render/Supabase)
    }
  : {
      host: process.env.DB_HOST || "localhost",
      port: process.env.PG_PORT || 5432,   // Postgres default port
      user: process.env.PG_USER || "postgres", 
      password: process.env.PG_PASSWORD || "postgres", // Provide your postgres password here!
      database: process.env.DB_NAME || "mpos_db"
    };

const pgPool = new Pool(poolConfig);

// A smart wrapper to translate MySQL queries to PostgreSQL
const formatQuery = (sql, params) => {
  let formattedSql = sql.replace(/`/g, '"'); // backticks to quotes
  
  // Replace MySQL JSON/Concat functions with PG equivalents
  formattedSql = formattedSql.replace(/JSON_OBJECT\([^)]+\)/gi, (match) => {
    return match.replace(/JSON_OBJECT/i, 'json_build_object');
  });
  
  formattedSql = formattedSql.replace(/GROUP_CONCAT\(([^)]+)\)/gi, 'string_agg($1::text, \',\')');
  
  // Replace placeholders ? with $1, $2, ...
  let index = 1;
  // Make sure not to replace ? inside quotes. A primitive approach for now.
  formattedSql = formattedSql.replace(/\?/g, () => `$${index++}`);

  // Auto-append RETURNING id for INSERT to simulate insertId
  if (/^\s*INSERT\s+INTO/i.test(formattedSql) && !/RETURNING/i.test(formattedSql)) {
    formattedSql += ' RETURNING id';
  }

  return formattedSql;
};

const makeQueryWrapper = (clientOrPool) => async (sql, params) => {
  try {
    const formattedSql = formatQuery(sql, params);
    // console.log("PG Query Executing:", formattedSql, params); // Uncomment for debugging
    const result = await clientOrPool.query(formattedSql, params);
    
    // Simulate mysql2 insertId behavior
    let wrapperResult = result.rows;
    if (result.command === 'INSERT' && result.rows.length > 0) {
      wrapperResult.insertId = result.rows[0].id;
    } else {
       // MySQL INSERT logic usually returns an object with insertId, not an empty array if nothing returned
       if (result.command === 'INSERT') {
          wrapperResult = { insertId: 0, affectedRows: result.rowCount };
       } else if (result.command === 'UPDATE' || result.command === 'DELETE') {
          wrapperResult = { affectedRows: result.rowCount };
       }
    }
    
    // Arrays returned have properties on them in MySQL sometimes
    wrapperResult.affectedRows = result.rowCount;

    // Simulate returning [rows, fields] array
    return [wrapperResult, result.fields];
  } catch (err) {
    if (err.code === '23505') {
       err.code = 'ER_DUP_ENTRY'; // Simulate MySQL Duplicate Entry Code
    }
    console.error("PG Query Error:", err.message, " | SQL:", sql);
    throw err;
  }
};

const poolWrapper = {
  query: makeQueryWrapper(pgPool),
  getConnection: async () => {
    const client = await pgPool.connect();
    return {
      query: makeQueryWrapper(client),
      release: () => client.release(),
      beginTransaction: async () => client.query('BEGIN'),
      commit: async () => client.query('COMMIT'),
      rollback: async () => client.query('ROLLBACK')
    };
  }
};

// Initial test connection
pgPool.connect()
  .then(client => {
    console.log('------------------------------------------------');
    console.log(`✅ POSTGRESQL CONNECTED SUCCESSFULLY (Wrapper active)`);
    if (process.env.DATABASE_URL) {
      console.log(`   🌍 Source:   DATABASE_URL (Cloud/Cluster)`);
    } else {
      console.log(`   📂 Database: ${process.env.DB_NAME || "mpos_db"}`);
      console.log(`   👤 User:     ${process.env.PG_USER || "postgres"}`);
      console.log(`   🌍 Host:     ${process.env.DB_HOST || 'localhost'}:${process.env.PG_PORT || 5432}`);
    }
    console.log('------------------------------------------------');
    client.release();
  })
  .catch(err => {
    console.error('❌ POSTGRESQL CONNECTION FAILED:', err.message);
  });

module.exports = poolWrapper;
