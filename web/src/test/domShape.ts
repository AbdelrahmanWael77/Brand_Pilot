/* Compares rendered markup with the old page's HTML by structure and text, not byte for byte: element names, their
   classes (sorted), dir / role / open attributes and the text, with whitespace collapsed. SVG icons count as one
   node. Used by golden tests of components. */
export function shape(html: string): string {
  const root = document.createElement('div');
  root.innerHTML = html;
  const walk = (n: Node): string => {
    if (n.nodeType === Node.TEXT_NODE) return (n.textContent || '').replace(/\s+/g, ' ');
    if (n.nodeType !== Node.ELEMENT_NODE) return '';
    const e = n as Element, tag = e.tagName.toLowerCase();
    if (tag === 'svg') return '[svg]';
    const cls = [...e.classList].sort().join('.');
    const at = ['dir', 'role', 'open'].filter((a) => e.hasAttribute(a)).map((a) => `${a}=${e.getAttribute(a)}`).join(',');
    return `<${tag}${cls ? '.' + cls : ''}${at ? '[' + at + ']' : ''}>${[...e.childNodes].map(walk).join('')}</${tag}>`;
  };
  return [...root.childNodes].map(walk).join('').replace(/> </g, '><').trim();
}
