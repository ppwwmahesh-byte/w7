const fs = require('fs');
const path = require('path');

// Fix shopSettings.js ON CONFLICT
const shopSettingsPath = path.join(__dirname, '..', 'shopSettings.js');
let shopSettingsContent = fs.readFileSync(shopSettingsPath, 'utf8');
shopSettingsContent = shopSettingsContent.replace(/ON CONFLICT \(id\) DO NOTHING/g, '');
shopSettingsContent = shopSettingsContent.replace(/INSERT INTO public\.shop_settings/, 'INSERT IGNORE INTO public.shop_settings');
fs.writeFileSync(shopSettingsPath, shopSettingsContent, 'utf8');
console.log('Fixed shopSettings.js');

// Replace JSON_ARRAYAGG with CONCAT('[', GROUP_CONCAT(...), ']')
const targetDirs = [path.join(__dirname, '..', 'routes')];

const processFile = (filePath) => {
    if (!filePath.endsWith('.js')) return;
    let content = fs.readFileSync(filePath, 'utf8');
    let original = content;

    // We have things like: (SELECT JSON_ARRAYAGG(JSON_OBJECT('id', id, 'code', code)) FROM barcodes WHERE product_id = p.id) as barcodes
    // Change to: (SELECT CONCAT('[', COALESCE(GROUP_CONCAT(JSON_OBJECT('id', id, 'code', code)), ''), ']') FROM barcodes WHERE product_id = p.id) as barcodes
    content = content.replace(/JSON_ARRAYAGG\((.*?)\)/g, "CONCAT('[', COALESCE(GROUP_CONCAT($1), ''), ']')");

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
console.log('MariaDB JSON backward compatibility replacements completed.');
