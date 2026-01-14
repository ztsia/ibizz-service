/**
 * Script to generate complete 31-page HTML preview for Form C
 * This matches the sample PDF design 100%
 */

const fs = require('fs');
const path = require('path');
const { buildCompleteFormCHtml } = require('./formCPdfService.js');

// Sample data for preview
const sampleData = {
    companyName: 'SAMPLE COMPANY SDN BHD',
    registrationNumber: '123456789',
    taxFileNumber: 'C123456789',
    yearOfAssessment: '2025',
    basicParticulars: {
        companyName: 'SAMPLE COMPANY SDN BHD',
        registrationNo: '123456789',
        taxIdentificationNumber: 'C123456789',
        incorporatedInMalaysia: true,
        labuanTIN: '',
        countryOfResidence: 'MYS',
        employerTIN: '',
        statusOfBusiness: '1',
        dateOfCommencement: '01/01/2020',
        accountingPeriod: '01/01/2024 to 31/12/2024',
        basisPeriod: '01/01/2024 to 31/12/2024',
        smeStatus: false,
        assetBackedSecurities: false,
        companyLimitedByGuarantee: false,
        controlledCompany: false,
        foreignCompanyWithoutShareCapital: false,
        statutoryBody: false,
        permanentEstablishment: true,
        substantialChangeInShareholding: '3',
        groupRelief: '3'
    },
    sectionA: {
        a1: {
            partI: {
                business1: 1000000,
                business2: 0,
                total: 1000000
            },
            partII: {
                partnership1: 0,
                partnership2: 0,
                total: 0
            },
            total: 1000000
        },
        a2: 0,
        a3: 1000000,
        a4: 0,
        a5: 1000000,
        a6: {
            i: 50000,
            ii: 10000,
            iii: 0,
            iv: 20000,
            v: 0,
            vi: 0,
            vii: 0,
            viii: 0,
            total: 80000
        },
        a7: 0,
        a8: 80000,
        a9: 1080000,
        a10: 0,
        a11: {
            i: 0,
            ii: 0,
            iii: 0,
            iv: 0
        },
        a12: 0,
        a13: 0,
        a14: 1080000,
        a15: 0,
        a16: 1080000,
        a17: 0,
        a18: 1080000,
        a19: 0,
        a20: 0
    },
    sectionB: {
        b1: 1080000,
        b2: {
            a: 600000,
            b: 480000,
            c: 0,
            d: 0,
            e: 0,
            f: 0
        },
        b3: 162000,
        b4: 0,
        b5: 0,
        b6: 162000,
        b7: 0,
        b8: 0,
        b9: 0,
        b10: 162000,
        b11: 0,
        b12a: 0,
        b12b: 0,
        b13: 162000
    },
    sectionC: {
        c1a: {
            amountAbsorbed: 50000,
            balanceCarriedForward: 10000
        },
        c1b: 0,
        c2: false,
        c3: {
            amountAbsorbed: 0
        },
        c4: {
            amountAbsorbed: 0
        }
    },
    sectionD: {},
    sectionE: {
        e1: 0,
        e2: 0,
        e3: 0,
        e4: 0
    },
    sectionF: {
        f1: false,
        f2: {
            grossInterestIncome: 0
        }
    },
    sectionG: {
        g1: {
            address: '123 Sample Street, 50000 Kuala Lumpur, Malaysia'
        },
        g2: false,
        g3a: '1',
        g7a: false,
        g8: 0,
        g9: false,
        g10: false
    },
    sectionH: {
        h2: false,
        h3a: false,
        h4a: false,
        h5a: false,
        h6a: false,
        h7: false,
        h8a: false
    },
    g17Attachment: {
        item3: 5000000,
        item30: 1200000,
        item31: 100000
    },
    auditor: {
        firmName: 'Sample Audit Firm',
        address: '456 Audit Street, 50000 Kuala Lumpur'
    },
    taxAgent: {
        name: 'Sample Tax Agent',
        approvalNo: 'TA123456'
    }
};

// Generate HTML
try {
    const html = buildCompleteFormCHtml(sampleData);
    const outputPath = path.join(__dirname, 'formC-preview-all-31-pages.html');
    fs.writeFileSync(outputPath, html, 'utf8');
    console.log(`✅ Successfully generated: ${outputPath}`);
    console.log(`📄 Total pages: 31 (check page numbers in the HTML)`);
} catch (error) {
    console.error('❌ Error generating HTML:', error);
    process.exit(1);
}


