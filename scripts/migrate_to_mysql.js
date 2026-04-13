const fs = require('fs');
const path = require('path');

const targetDirs = [
    path.join(__dirname, '..', 'routes'),
    path.join(__dirname, '..')
];

const processFile = (filePath) => {
    if (!filePath.endsWith('.js') && !filePath.endsWith('.ts')) return;
    if (filePath.includes('node_modules') || filePath.includes('db.js') || filePath.includes('migrate_to_mysql.js')) return;

    let content = fs.readFileSync(filePath, 'utf8');
    let original = content;

    // 1. Replace placeholder variables: $1, $2, $3 -> ?
    // Need to be careful. In SQL strings, replace \$[0-9]+ with ?
    // We can use a regex that looks for pool.query context, but for simplicity, we'll replace $1, $2, etc inside strings.
    // A safer regex replaces \$[0-9]+ globally, but be careful with template literals like `${$1}`
    // Let's replace \$[0-9]+ with ?
    content = content.replace(/\$[0-9]+/g, '?');

    // 2. Remove RETURNING clauses
    // RETURNING *
    content = content.replace(/\bRETURNING\s+\*/gi, '');
    // RETURNING id, username, etc.
    content = content.replace(/\bRETURNING\s+([a-zA-Z0-9_,\s]+)(?=`|"|'|\n|\r|;)/gi, '');

    // 3. Replace const { rows } = await pool.query(...) with const [rows] = await pool.query(...)
    content = content.replace(/const\s+\{\s*rows\s*\}\s*=\s*await\s+pool\.query/g, 'const [rows] = await pool.query');
    content = content.replace(/let\s+\{\s*rows\s*\}\s*=\s*await\s+pool\.query/g, 'let [rows] = await pool.query');

    // 4. Handle const result = await pool.query(...)
    // Sometimes it's result.rows. Let's do a basic replace of .rows to [0] ONLY if it's after a pool query.
    // It's safer to leave .rows and redefine result in the code: const [rows, fields] = await pool.query(...) then result = { rows, rowCount: rows.length or affectedRows }
    // Instead, let's inject a helper:
    // pool.query in MySQL returns [result, fields]. 
    // For SELECT, result is array of objects.
    // For INSERT/UPDATE/DELETE, result is object with affectedRows, insertId.
    // This is too complex for simple regex.

    // Let's just do the basics and I'll manually fix the rowCount / rows access.
    content = content.replace(/\.rowCount/g, '.length'); // For SELECTs (assuming we change returns to arrays)
    // Actually, let's just do step 1, 2, 3

    if (content !== original) {
        fs.writeFileSync(filePath, content, 'utf8');
        console.log(`Updated: ${filePath}`);
    }
};

const walkSync = (dir) => {
    const files = fs.readdirSync(dir);
    for (const file of files) {
        const fullPath = path.join(dir, file);
        if (fs.statSync(fullPath).isDirectory()) {
            if (!['node_modules', 'scripts'].includes(file)) {
                walkSync(fullPath);
            }
        } else {
            processFile(fullPath);
        }
    }
};

targetDirs.forEach((dir) => {
    if (dir.endsWith('routes')) {
        walkSync(dir);
    } else {
        // just specific files in root
        ['auth.js', 'shopSettings.js'].forEach(file => {
            const p = path.join(dir, file);
            if (fs.existsSync(p)) processFile(p);
        });
    }
});

console.log('Migration script completed.');
