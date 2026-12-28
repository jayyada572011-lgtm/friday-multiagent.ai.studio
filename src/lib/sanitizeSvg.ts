import DOMPurify from 'dompurify';

const HTML_TO_XML_ENTITIES: Record<string, string> = {
  '&nbsp;': '&#160;',
  '&copy;': '&#169;',
  '&reg;': '&#174;',
  '&mdash;': '&#8212;',
  '&ndash;': '&#8211;',
  '&hellip;': '&#8230;',
  '&rsquo;': '&#8217;',
  '&lsquo;': '&#8216;',
  '&rdquo;': '&#8221;',
  '&ldquo;': '&#8220;',
  '&times;': '&#215;',
  '&bull;': '&#8226;',
};

export function normalizeSvgXmlEntities(svg: string): string {
  return svg.replace(
    /&(?:nbsp|copy|reg|mdash|ndash|hellip|rsquo|lsquo|rdquo|ldquo|times|bull);/gi,
    (match) => HTML_TO_XML_ENTITIES[match.toLowerCase()] || ' '
  );
}

/**
 * Sanitizes dynamically generated or externally provided SVG markup before rendering.
 * Strips scripts, foreignObject, inline event handlers, unsafe href/xlink:href schemes,
 * and replaces HTML-only named entities (like &nbsp;) with strict XML-valid equivalents.
 */
export function sanitizeSvg(rawSvg: string | null | undefined): string {
  if (!rawSvg || typeof rawSvg !== 'string') return '';
  const trimmed = rawSvg.trim();
  if (!trimmed.toLowerCase().includes('<svg')) return '';

  const cleaned = DOMPurify.sanitize(trimmed, {
    USE_PROFILES: { svg: true, svgFilters: true },
    FORBID_TAGS: ['script', 'foreignObject', 'iframe', 'object', 'embed', 'style', 'animate', 'set'],
    FORBID_ATTR: [
      'onload',
      'onerror',
      'onclick',
      'onmouseover',
      'onmouseenter',
      'onmouseleave',
      'onfocus',
      'onblur',
      'onsubmit',
    ],
  });

  const xmlSafe = normalizeSvgXmlEntities(cleaned);
  if (!xmlSafe) return '';
  if (!/xmlns\s*=\s*["']http:\/\/www\.w3\.org\/2000\/svg["']/i.test(xmlSafe)) {
    return xmlSafe.replace(/^<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"');
  }
  return xmlSafe;
}
