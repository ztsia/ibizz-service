const fs = require('fs');
const path = require('path');

try {
    const content = fs.readFileSync('utils/seeds/generic_form_template.json', 'utf8');
    const templates = JSON.parse(content);

    if (Array.isArray(templates)) {
        console.log('Found ' + templates.length + ' templates:');
        templates.forEach(t => {
            console.log(`- ID: ${t.id}, Name: ${t.formName || t.title}`);
            // Also look for tables inside fields
            if (t.pages) {
                t.pages.forEach(p => {
                    if (p.sections) {
                        p.sections.forEach(s => {
                            if (s.fields) {
                                s.fields.forEach(f => {
                                    if (f.inputType === 'fixed_table' || f.inputType === 'form_lookup' || f.addForm) {
                                        console.log(`  > Field: ${f.id} (Type: ${f.inputType}, AddForm: ${f.addForm})`);
                                    }
                                });
                            }
                        });
                    }
                });
            }
        });
    } else {
        console.log('Template file is not an array');
    }
} catch (e) {
    console.error('Error:', e.message);
}
