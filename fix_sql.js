const fs = require('fs');
const path = require('path');

const sqlPath = path.join(__dirname, '../deployment_package/Database/mpos_pg_schema.sql');
let sql = fs.readFileSync(sqlPath, 'utf8');

// We need to extract foreign key constraints and put them at the end as ALTER TABLE statements
const tableRegex = /CREATE TABLE IF NOT EXISTS "([^"]+)" \(([\s\S]*?)\);/g;

let newSql = '';
let alterStatements = '';

let match;
while ((match = tableRegex.exec(sql)) !== null) {
  const tableName = match[1];
  let tableBody = match[2];
  
  // Find constraints in this table
  // Example: CONSTRAINT "barcodes_ibfk_1" FOREIGN KEY ("product_id") REFERENCES "products" ("id") ON DELETE CASCADE
  const constraintRegex = /,\s*CONSTRAINT\s+"([^"]+)"\s+FOREIGN KEY\s+\("([^"]+)"\)\s+REFERENCES\s+"([^"]+)"\s*\("([^"]+)"\)(?:\s+ON DELETE (CASCADE|SET NULL))?/g;
  
  let newTableBody = tableBody;
  let constraintMatch;
  while ((constraintMatch = constraintRegex.exec(tableBody)) !== null) {
    const fullMatch = constraintMatch[0];
    const constraintName = constraintMatch[1];
    const colName = constraintMatch[2];
    const refTable = constraintMatch[3];
    const refCol = constraintMatch[4];
    const onDelete = constraintMatch[5] ? ` ON DELETE ${constraintMatch[5]}` : '';
    
    // Remove from table body
    newTableBody = newTableBody.replace(fullMatch, '');
    
    // Add to alter statements
    alterStatements += `ALTER TABLE "${tableName}" ADD CONSTRAINT "${constraintName}" FOREIGN KEY ("${colName}") REFERENCES "${refTable}" ("${refCol}")${onDelete};\n`;
  }
  
  // Clean up any trailing commas from the last column before the constraint was removed
  newTableBody = newTableBody.replace(/,\s*$/, '\n');
  
  newSql += `CREATE TABLE IF NOT EXISTS "${tableName}" (${newTableBody});\n\n`;
}

// Add everything else (inserts, sequences) that are not CREATE TABLE
const nonTableContent = sql.replace(tableRegex, '');

// Clean up weird types from before if any
newSql = newSql.replace(/tinyINTEGER/g, 'SMALLINT');
newSql = newSql.replace(/BIGINTEGER/g, 'BIGINT');
newSql = newSql.replace(/tinyINTEGER/g, 'SMALLINT');

fs.writeFileSync(sqlPath, newSql + '\n-- FOREIGN KEY CONSTRAINTS --\n' + alterStatements + nonTableContent);
console.log('Fixed SQL references successfully!');
