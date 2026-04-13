const fs = require('fs');
const path = require('path');

const targetDirs = [path.join(__dirname, '..', 'routes')];

const processFile = (filePath) => {
    if (!filePath.endsWith('.js')) return;
    let content = fs.readFileSync(filePath, 'utf8');
    let original = content;

    // Replace json_agg with JSON_ARRAYAGG
    content = content.replace(/json_agg/g, 'JSON_ARRAYAGG');

    // Replace json_build_object with JSON_OBJECT
    content = content.replace(/json_build_object/g, 'JSON_OBJECT');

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
            walkSync(fullPath);
        } else {
            processFile(fullPath);
        }
    }
};

targetDirs.forEach(dir => walkSync(dir));
console.log('JSON replace completed.');
