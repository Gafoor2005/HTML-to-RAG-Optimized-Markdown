const fs = require('fs');
const { JSDOM } = require('jsdom');

// Read HTML file
const html = fs.readFileSync(process.argv[2] || 'data2.txt', 'utf8');
const dom = new JSDOM(html);
const document = dom.window.document;

let output = '# HTML Structure Analysis\n\n';

// Extract all buttons
const buttons = document.querySelectorAll('button');
output += `## Buttons (${buttons.length} found)\n\n`;
buttons.forEach((btn, i) => {
    const classes = btn.className || 'no-class';
    const id = btn.id || 'no-id';
    const type = btn.type || 'button';
    const title = btn.title || btn.getAttribute('aria-label') || 'no-title';
    const text = btn.textContent.trim().substring(0, 50) || 'no-text';
    
    output += `### Button ${i + 1}\n`;
    output += `- **Class**: \`${classes}\`\n`;
    output += `- **ID**: \`${id}\`\n`;
    output += `- **Type**: \`${type}\`\n`;
    output += `- **Title/Label**: ${title}\n`;
    output += `- **Text**: ${text}\n\n`;
});

// Extract all divs with classes
const divsWithClasses = document.querySelectorAll('div[class]');
output += `## Divs with Classes (${divsWithClasses.length} found)\n\n`;
divsWithClasses.forEach((div, i) => {
    if (i < 20) { // Limit to first 20
        const classes = div.className;
        const id = div.id || 'no-id';
        output += `- **Div ${i + 1}**: \`${classes}\` (ID: \`${id}\`)\n`;
    }
});

// Extract all interactive elements
output += `\n## All Interactive Elements\n\n`;
const interactive = document.querySelectorAll('button, input, a, select, textarea');
output += `Found ${interactive.length} interactive elements\n\n`;

interactive.forEach((el, i) => {
    if (i < 30) { // Limit to first 30
        const tag = el.tagName.toLowerCase();
        const classes = el.className || 'no-class';
        const id = el.id || 'no-id';
        const type = el.type || tag;
        
        output += `${i + 1}. **${tag}** - Class: \`${classes}\` | ID: \`${id}\` | Type: ${type}\n`;
    }
});

// Write output
const outputFile = process.argv[3] || 'structure_analysis.md';
fs.writeFileSync(outputFile, output);
console.log(`Structure analysis saved to ${outputFile}`);
