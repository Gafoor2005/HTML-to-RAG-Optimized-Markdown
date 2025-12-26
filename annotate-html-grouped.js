const fs = require('fs');
const { JSDOM } = require('jsdom');

const inputPath = process.argv[2] || 'data2.txt';
const html = fs.readFileSync(inputPath, 'utf8');
const dom = new JSDOM(html);
const document = dom.window.document;

function isSkippable(node) {
  const parent = node.parentElement;
  if (!parent) return false;
  const tag = parent.tagName ? parent.tagName.toLowerCase() : '';
  return tag === 'script' || tag === 'style';
}

function closestInteractive(node) {
  let el = node.parentElement;
  while (el) {
    const t = el.tagName ? el.tagName.toLowerCase() : '';
    if (['button', 'a', 'input', 'select', 'textarea', 'label', 'summary'].includes(t)) return el;
    const role = el.getAttribute && (el.getAttribute('role') || '').toLowerCase();
    if (role && ['button', 'link', 'checkbox', 'switch', 'menuitem', 'tab', 'combobox', 'progressbar', 'slider'].includes(role)) return el;
    el = el.parentElement;
  }
  return null;
}

// Utility/spacing classes to drop from parent labels to keep chains compact
const UTILITY_CLASSES = new Set([
  'l-container',
  'l-fullwidth',
  'sc-ml-3x',
  'sc-mr-3x',
  'sc-p-2x',
  'sc-pb-1x',
  'sc-px-2x',
  'sc-mx-1x',
  'sc-mr-2x',
  'sc-mr-1x',
  'sc-mr-3x',
  'sc-py-0.75x',
  'sc-button',
  'sc-button-small',
  'sc-button-large',
  'sc-button-secondary',
  'sc-button-icon',
  'sc-link-light',
  'sc-link-secondary',
  'sc-text-h5',
  'sc-truncate',
  'g-z-index-control-bar',
  'm-visible',
  'sc-text-primary',
  'sc-text-h2',
  'sc-text-h4',
  'sc-py-1x',
  'sc-px-1.5x',
  'sc-py-0.75x',
  'sc-mr-2x',
  'sc-mr-1x',
  'sc-mr-3x',
  'sc-ml-2x',
  'sc-mx-1x',
  'sc-p-1x',
  'sc-p-2x',
  'sc-pb-1x',
  'sc-px-2x',
  'sc-pt-1x',
  'sc-pb-2x',
]);

function parentChain(el, maxDepth = 3) {
  const chain = [];
  let current = el.parentElement;
  let depth = 0;
  while (current && current.tagName && current.tagName.toLowerCase() !== 'body' && depth < maxDepth) {
    const tag = current.tagName.toLowerCase();
    const id = (current.getAttribute('id') || '').trim();
    const clsRaw = (current.getAttribute('class') || '').trim();
    const clsFiltered = clsRaw
      .split(/\s+/)
      .filter(Boolean)
      .filter((c) => !UTILITY_CLASSES.has(c));
    let label = tag;
    if (id) label += `#${id}`;
    if (clsFiltered.length) {
      label += `.${clsFiltered.join('.')}`;
    }
    chain.push(label);
    current = current.parentElement;
    depth += 1;
  }
  return chain.reverse();
}

function slugify(text) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'section';
}

function collectAttributes(el) {
  const attrs = [];
  const stateNames = [
    'aria-expanded',
    'aria-pressed',
    'aria-selected',
    'aria-checked',
    'aria-disabled',
    'aria-current',
    'aria-busy',
  ];
  const states = [];
  for (const name of stateNames) {
    const v = el.getAttribute(name);
    if (v !== null) states.push(`${name.replace('aria-', '')}=${v}`);
  }
  if (states.length) attrs.push(`STATE ${states.join(' ')}`);

  const tag = el.tagName.toLowerCase();
  const cls = (el.getAttribute('class') || '').trim();
  const id = (el.getAttribute('id') || '').trim();
  attrs.push(`el=${tag}`);
  if (cls) attrs.push(`cls="${cls}"`);
  if (id) attrs.push(`id="${id}"`);

  if (tag === 'a') {
    const href = el.getAttribute('href') || '';
    const title = el.getAttribute('title') || '';
    if (href) attrs.push(`href="${href}"`);
    if (title) attrs.push(`title="${title}"`);
  }
  if (tag === 'button' || tag === 'input') {
    const type = el.getAttribute('type') || '';
    const title = el.getAttribute('title') || el.getAttribute('aria-label') || '';
    if (type) attrs.push(`type="${type}"`);
    if (title) attrs.push(`lbl="${title}"`);
  }
  const role = el.getAttribute('role') || '';
  if (role) attrs.push(`role="${role}"`);

  if (el.attributes) {
    for (const attr of Array.from(el.attributes)) {
      const name = attr.name;
      if (name.startsWith('aria-') || name.startsWith('data-')) {
        if (!stateNames.includes(name)) {
          attrs.push(`${name}="${attr.value}"`);
        }
      }
    }
  }
  return attrs;
}

function normalizeText(t) {
  return t.replace(/\s+/g, ' ').trim();
}

const grouped = new Map();

function getAccessibleText(el) {
  // Prefer textual content
  const text = normalizeText((el.textContent || '').trim());
  if (text) return text;
  // ARIA label
  const aria = (el.getAttribute('aria-label') || '').trim();
  if (aria) return aria;
  // Title attribute
  const title = (el.getAttribute('title') || '').trim();
  if (title) return title;
  // Image alt inside links or buttons
  const img = el.querySelector('img[alt]');
  if (img) {
    const alt = (img.getAttribute('alt') || '').trim();
    if (alt) return alt;
  }
  // SVG accessible text: aria-label, aria-labelledby (ids), <title>, <desc>
  const svg = el.querySelector('svg');
  if (svg) {
    const svgAria = (svg.getAttribute('aria-label') || '').trim();
    if (svgAria) return svgAria;
    const svgLabelledBy = (svg.getAttribute('aria-labelledby') || '').trim();
    if (svgLabelledBy) {
      const ids = svgLabelledBy.split(/\s+/).filter(Boolean);
      const parts = [];
      for (const id of ids) {
        const ref = svg.querySelector('#' + id) || document.getElementById(id);
        if (ref) {
          const t = normalizeText((ref.textContent || '').trim());
          if (t) parts.push(t);
        }
      }
      if (parts.length) return parts.join(' ');
    }
    const svgTitleEl = svg.querySelector('title');
    if (svgTitleEl) {
      const t = normalizeText((svgTitleEl.textContent || '').trim());
      if (t) return t;
    }
    const svgDescEl = svg.querySelector('desc');
    if (svgDescEl) {
      const d = normalizeText((svgDescEl.textContent || '').trim());
      if (d) return d;
    }
  }
  // Labeled by another element
  const labelledBy = el.getAttribute('aria-labelledby');
  if (labelledBy) {
    const ref = document.getElementById(labelledBy);
    if (ref) {
      const refText = normalizeText((ref.textContent || '').trim());
      if (refText) return refText;
    }
  }
  return '';
}

// Iterate interactive elements directly to also capture icon-only links/buttons
const interactiveSelector = 'a, button, input, select, textarea, label, summary';
for (const el of Array.from(document.querySelectorAll(interactiveSelector))) {
  const text = getAccessibleText(el);
  if (!text) continue;
  const chain = parentChain(el).join(' > ') || '(no parents)';
  const attrsArr = collectAttributes(el);
  const attrsKey = attrsArr.join(' ');
  const entry = { text, attrs: attrsArr, tag: el.tagName.toLowerCase(), key: attrsKey };
  if (!grouped.has(chain)) grouped.set(chain, []);
  grouped.get(chain).push(entry);
}

// Collect non-interactive visible text nodes for richer RAG context
const walker = document.createTreeWalker(document.body || document, dom.window.NodeFilter.SHOW_TEXT);
while (walker.nextNode()) {
  const node = walker.currentNode;
  if (isSkippable(node)) continue;
  const txt = normalizeText(node.nodeValue || '');
  if (!txt) continue;
  // Skip if this text is inside an interactive element we already captured
  const interactiveAncestor = closestInteractive(node);
  if (interactiveAncestor) continue;
  const parent = node.parentElement;
  if (!parent || !parent.tagName) continue;
  const chain = parentChain(parent).join(' > ') || '(no parents)';
  const entry = { text: txt, attrs: [`el=${parent.tagName.toLowerCase()}`], tag: parent.tagName.toLowerCase(), key: `text-${txt}`, kind: 'text' };
  if (!grouped.has(chain)) grouped.set(chain, []);
  grouped.get(chain).push(entry);
}

let out = '# Grouped Interactive Elements\n\n';
for (const [chain, entries] of grouped.entries()) {
  const slug = slugify(chain.split(' > ').slice(-1)[0] || chain);
  out += `## ${chain} {#${slug}}\n`;
  // List each entry (no deduplication) and move STATE to front inline
  for (const item of entries) {
    const attrParts = item.attrs;
    const statePartIndex = attrParts.findIndex((p) => p.startsWith('STATE '));
    let statePrefix = '';
    let rest = attrParts;
    if (statePartIndex !== -1) {
      statePrefix = attrParts[statePartIndex] + ' ';
      rest = attrParts.slice(0, statePartIndex).concat(attrParts.slice(statePartIndex + 1));
    }
    const label = item.kind === 'text' ? item.text : `**${item.text}**`;
    out += `- ${statePrefix}${label} — ${rest.join(' ')}\n`;
  }
  out += '\n';
}

process.stdout.write(out);
