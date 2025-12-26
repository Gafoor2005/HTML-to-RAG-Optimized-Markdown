
# HTML to RAG-Optimized Markdown Converter

Converts HTML to Markdown with semantic hierarchy and interactive element metadata for RAG indexing.

## Usage

```bash
node annotate-html-flow.js input.html > output.md
```

## Example

See a real conversion:
- **Input**: [data3.txt](data3.txt) - SoundCloud search page HTML
- **Script**: [annotate-html-flow.js](annotate-html-flow.js)
- **Output**: [annotated_flowv2.md](annotated_flowv2.md) - RAG-optimized Markdown

```bash
node annotate-html-flow.js data3.txt > annotated_flowv2.md
```

## Features

- **Semantic sections**: Detects `<header>`, `<main>`, `<footer>`, `<nav>`, `<aside>`, `<section>`, `<article>` with full attributes
- **Heading hierarchy**: Renders h1-h6 tags with proper Markdown syntax
- **Interactive elements**: Annotates links, buttons, inputs with metadata (class, id, href, ARIA attributes)
- **Accessible names**: Extracts text from aria-label, aria-labelledby, title, img alt, SVG content
- **ARIA states**: Includes aria-expanded, aria-pressed, aria-selected, etc.
- **Document flow**: Preserves source order with hierarchical indentation
- **Iframe exclusion**: Skips iframe content

## Output Format

```markdown
# Page Title

- ### Header [role="banner"]
    - **Home** — [element=a href="/" class="nav-link"]
    - **Sign in** — [element=button type="button" aria-label="Sign in"]

- ### Main [role="main"]
    ## Search Results
    - Result text
    - **Play** — [element=button aria-pressed="false"]
```

## Dependencies

```bash
npm install jsdom
```