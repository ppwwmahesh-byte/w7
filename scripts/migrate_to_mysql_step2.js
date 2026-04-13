const fs = require('fs');
const path = require('path');

const targetDirs = [
    path.join(__dirname, '..', 'routes'),
    path.join(__dirname, '..', 'services'),
    path.join(__dirname, '..')
];

const processFile = (filePath) => {
    if (!filePath.endsWith('.js') && !filePath.endsWith('.ts')) return;
    if (filePath.includes('node_modules') || filePath.includes('db.js') || filePath.includes('migrate_to_mysql')) return;

    let content = fs.readFileSync(filePath, 'utf8');
    let original = content;

    // Replace variable.rows with variable[0]
    content = content.replace(/\b([a-zA-Z0-9_]+)\.rows\b/g, '$1[0]');

    // Replace variable.rowCount with variable[0].length (assumes mostly SELECTs)
    // We'll have to manually fix UPDATE/DELETE affectedRows if any fail, or just use variable[0].affectedRows || variable[0].length
    // Safer: `($1[0].length !== undefined ? $1[0].length : $1[0].affectedRows)`
    content = content.replace(/\b([a-zA-Z0-9_]+)\.rowCount\b/g, '($1[0].length !== undefined ? $1[0].length : $1[0].affectedRows)');

    // Fix PostgreSQL JSON arrays in INSERT/UPDATE
    // Postgres array inserting: $1 (where $1 is ['url1', 'url2'])
    // MySQL requires JSON.stringify for JSON columns if we are using string concatenation or normal driver mapping for JSON.
    // Actually mysql2 handles JSON if we pass stringified JSON or standard JS arrays (sometimes). We'll handle this based on errors.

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
    if (dir.endsWith('routes') || dir.endsWith('services')) {
        walkSync(dir);
    } else {
        ['auth.js', 'shopSettings.js', 'server.js', 'test-product-api.js'].forEach(file => {
            const p = path.join(dir, file);
            if (fs.existsSync(p)) processFile(p);
        });
    }
});

console.log('Migration step 2 completed.');
