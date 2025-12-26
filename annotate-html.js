const fs = require('fs');
const { JSDOM } = require('jsdom');

const inputPath = process.argv[2] || 'data2.txt';
const html = fs.readFileSync(inputPath, 'utf8');
const dom = new JSDOM(html);
const document = dom.window.document;

function isSkippable(node) {
  // Skip text inside script/style tags
  const parent = node.parentElement;
  if (!parent) return false;
  const tag = parent.tagName ? parent.tagName.toLowerCase() : '';
  return tag === 'script' || tag === 'style';
}

function closestInteractive(node) {
  let el = node.parentElement;
  while (el) {
    const t = el.tagName ? el.tagName.toLowerCase() : '';
    if (['button', 'a', 'input', 'select', 'textarea', 'label', 'summary'].includes(t)) {
      return el;
    }
    // Consider ARIA roles as interactive too
    const role = el.getAttribute && (el.getAttribute('role') || '').toLowerCase();
    if (role && ['button', 'link', 'checkbox', 'switch', 'menuitem', 'tab', 'combobox', 'progressbar', 'slider'].includes(role)) {
      return el;
    }
    el = el.parentElement;
  }
  return null;
}

function parentContainers(el, maxDepth = 4) {
  const parts = [];
  let current = el.parentElement;
  let depth = 0;
  while (current && current.tagName && current.tagName.toLowerCase() !== 'body' && depth < maxDepth) {
    const tag = current.tagName.toLowerCase();
    const id = (current.getAttribute('id') || '').trim();
    const cls = (current.getAttribute('class') || '').trim();
    if (id || cls) {
      let label = tag;
      if (id) label += `#${id}`;
      if (cls) {
        const dotted = cls.split(/\s+/).filter(Boolean).join('.');
        if (dotted) label += `.${dotted}`;
      }
      parts.push(label);
    }
    current = current.parentElement;
    depth += 1;
  }
  return parts.reverse();
}

function describeEl(el) {
  const tag = el.tagName.toLowerCase();
  const cls = (el.getAttribute('class') || '').trim();
  const id = (el.getAttribute('id') || '').trim();
  const attrs = [`element=${tag}`];

  // Prominent ARIA states block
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
    if (v !== null) {
      states.push(`${name.replace('aria-', '')}=${v}`);
    }
  }
  const statePrefix = states.length ? `[STATE ${states.join(' ')}] ` : '';
  if (cls) attrs.push(`class="${cls}"`);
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
    if (title) attrs.push(`label="${title}"`);
  }

  // Include ARIA role if present
  const role = el.getAttribute('role') || '';
  if (role) attrs.push(`role="${role}"`);

  // Parent container chain
  const parents = parentContainers(el);
  if (parents.length) {
    attrs.push(`parents="${parents.join(' > ')}"`);
  }

  // Append all aria-* and data-* attributes for richer context
  if (el.attributes) {
    for (const attr of Array.from(el.attributes)) {
      const name = attr.name;
      // Skip state attrs already captured in statePrefix
      if (stateNames.includes(name)) continue;
      if (name.startsWith('aria-') || name.startsWith('data-')) {
        attrs.push(`${name}="${attr.value}"`);
      }
    }
  }

  return `${statePrefix}[${attrs.join(' ')}]`;
}

function normalizeText(t) {
  return t.replace(/\s+/g, ' ').trim();
}

const walker = document.createTreeWalker(document.body || document, dom.window.NodeFilter.SHOW_TEXT);
let lines = [];

while (walker.nextNode()) {
  const node = walker.currentNode;
  if (isSkippable(node)) continue;

  const text = normalizeText(node.nodeValue || '');
  if (!text) continue;

  const interactiveEl = closestInteractive(node);
  if (interactiveEl) {
    lines.push(`${text}\n${describeEl(interactiveEl)}\n`);
  } else {
    lines.push(`${text}\n`);
  }
}

// Collapse multiple consecutive empty lines similar to html2text style
const output = lines.join('\n').replace(/\n{3,}/g, '\n\n');
process.stdout.write(output);
