const pool = require('./db');
async function get() {
  const [rows] = await pool.query('SELECT * FROM users');
  let str = 'INSERT INTO users (id, name, username, password, role, phone, email) VALUES\n';
  const vals = rows.map(r => {
    const esc = (v) => v ? "'" + v.replace(/'/g, "''") + "'" : 'NULL';
    return `(${r.id}, ${esc(r.name)}, ${esc(r.username)}, ${esc(r.password)}, ${esc(r.role || 'user')}, ${esc(r.phone)}, ${esc(r.email)})`;
  }).join(',\n');
  console.log(str + vals + ';');
  
  // reset sequences to avoid duplicate id conflicts
  const maxId = Math.max(...rows.map(r => r.id), 0);
  console.log(`\nSELECT setval('users_id_seq', ${maxId > 0 ? maxId : 1}, true);`);
  process.exit(0);
}
get().catch(e => {console.error(e); process.exit(1);});
