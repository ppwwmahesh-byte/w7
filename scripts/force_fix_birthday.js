const fs = require('fs');
const p = 'c:/Users/Mahesh/Desktop/billing/p1/backend/services/birthdayScheduler.js';
let content = fs.readFileSync(p, 'utf8');
content = content.replace(/\$1/g, '?').replace(/\$2/g, '?').replace(/\$3/g, '?');

if (content.includes('const { rows: customers } = await pool.query')) {
    content = content.replace('const { rows: customers } = await pool.query', 'const [customers] = await pool.query');
}

if (content.includes('settingsRes[0].length !== undefined')) {
    content = content.replace('if ((settingsRes[0].length !== undefined ? settingsRes[0].length : settingsRes[0].affectedRows) > 0) {', 'if (settingsRes && settingsRes.length > 0) {');
    content = content.replace('const s = settingsRes[0][0];', 'const s = settingsRes[0];');
}
fs.writeFileSync(p, content, 'utf8');
console.log('Fixed birthdayScheduler.js');
