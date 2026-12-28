export function stripMarkdownForDoc(raw: string): string {
  return String(raw || '')
    .replace(/```[\s\S]*?```/g, (block) => block.replace(/^```\w*\n?/, '').replace(/```$/, '').trim())
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/\*(.*?)\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, '$1 ($2)')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function deriveSmartWorkspaceTitle(promptText: string, answerText: string): string {
  const fromPrompt = String(promptText || '')
    .replace(/[^\w\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (fromPrompt.length >= 4) {
    return fromPrompt.slice(0, 64).trim();
  }
  const firstHeading = String(answerText || '').match(/^#{1,3}\s+(.+)$/m)?.[1];
  if (firstHeading) {
    return stripMarkdownForDoc(firstHeading).slice(0, 64).trim() || 'Friday Note';
  }
  const firstLine = stripMarkdownForDoc(answerText).split('\n')[0] || '';
  return firstLine.slice(0, 64).trim() || `Friday Note ${new Date().toLocaleDateString()}`;
}

export function extractSheetRowsFromMarkdown(raw: string): string[][] {
  const lines = String(raw || '').split('\n');
  const tableLines: string[] = [];
  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith('|') && trimmed.endsWith('|') && trimmed.length > 2) {
      if (/^\|[\s:|-]+\|$/.test(trimmed)) continue;
      tableLines.push(trimmed);
    }
  }
  if (tableLines.length >= 2) {
    return tableLines.slice(0, 200).map((row) =>
      row
        .slice(1, -1)
        .split('|')
        .map((cell) => stripMarkdownForDoc(cell.trim()).slice(0, 500))
    );
  }

  const rows: string[][] = [['Section', 'Details']];
  let currentSection = 'Summary';
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    const headingMatch = line.match(/^#{1,6}\s+(.+)$/);
    if (headingMatch) {
      currentSection = stripMarkdownForDoc(headingMatch[1]).slice(0, 120);
      continue;
    }
    const cleanLine = stripMarkdownForDoc(line.replace(/^[-*•\d.)]+\s+/, '')).slice(0, 500);
    if (cleanLine) {
      const colonIdx = cleanLine.indexOf(':');
      if (colonIdx > 1 && colonIdx < 48) {
        rows.push([cleanLine.slice(0, colonIdx).trim(), cleanLine.slice(colonIdx + 1).trim()]);
      } else {
        rows.push([currentSection, cleanLine]);
      }
    }
    if (rows.length >= 150) break;
  }
  return rows.length > 1 ? rows : [['Summary', stripMarkdownForDoc(raw).slice(0, 500)]];
}

export function extractSlidesFromMarkdown(
  raw: string,
  deckTitle: string
): { heading: string; body: string }[] {
  const cleaned = String(raw || '').trim();
  const sections: { heading: string; body: string }[] = [];
  const lines = cleaned.split('\n');
  let curHeading = '';
  let curBody: string[] = [];

  const flush = () => {
    const bodyText = stripMarkdownForDoc(curBody.join('\n')).slice(0, 750);
    if (curHeading || bodyText) {
      sections.push({
        heading: stripMarkdownForDoc(curHeading || deckTitle).slice(0, 90),
        body: bodyText,
      });
    }
    curHeading = '';
    curBody = [];
  };

  for (const line of lines) {
    const match = line.trim().match(/^#{1,3}\s+(.+)$/);
    if (match) {
      flush();
      curHeading = match[1].trim();
    } else if (line.trim()) {
      curBody.push(line.trim());
    }
  }
  flush();

  if (sections.length === 0) {
    const plain = stripMarkdownForDoc(cleaned);
    const chunks = plain.match(/.{1,420}(\s|$)/g) || [plain];
    return chunks.slice(0, 5).map((chunk, i) => ({
      heading: i === 0 ? deckTitle : `${deckTitle} (${i + 1})`,
      body: chunk.trim(),
    }));
  }
  return sections.slice(0, 6);
}
