const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, 'seeds/generic_form_template.json');

// Read as buffer to properly detect BOM
const buffer = fs.readFileSync(filePath);

// Check for UTF-8 BOM (EF BB BF) and strip it
let content;
if (buffer[0] === 0xEF && buffer[1] === 0xBB && buffer[2] === 0xBF) {
    console.log('Found UTF-8 BOM, stripping...');
    content = buffer.slice(3).toString('utf8');
} else {
    content = buffer.toString('utf8');
}

// Write back without BOM
fs.writeFileSync(filePath, content, { encoding: 'utf8' });
console.log('File cleaned successfully!');

// Validate JSON
try {
    JSON.parse(content);
    console.log('✅ JSON is valid');
} catch (e) {
    console.error('❌ JSON Error:', e.message);
}
