export type AnswerStyle =
  | 'simple'
  | 'steps'
  | 'example'
  | 'compare'
  | 'short'
  | 'expert'
  | 'balanced';

export type OptimalThinkingDepth = 'low' | 'medium' | 'high';

/**
 * Detects the best plain-language explanation style for a user's prompt.
 */
export function detectRequestedAnswerStyle(prompt: string): AnswerStyle {
  const lower = String(prompt || '').trim().toLowerCase();
  if (!lower) return 'balanced';

  if (
    /\b(eli5|explain like|in simple|simpler|easy way|easy language|easy words|beginner|for a child|for a kid|plain english|dumb it down|anyone can understand|simple terms|simple words|aasan bhasha)\b/i.test(
      lower
    )
  ) {
    return 'simple';
  }
  if (
    /\b(step by step|step-by-step|steps to|how do i|how to|guide me|roadmap|tutorial|procedure|instructions|checklist)\b/i.test(
      lower
    )
  ) {
    return 'steps';
  }
  if (
    /\b(real.?world example|real.?life example|give me an example|example of|analogy|metaphor|for example)\b/i.test(
      lower
    )
  ) {
    return 'example';
  }
  if (
    /\b(compare|comparison|vs\.?|versus|difference between|which is better|pros and cons|pros & cons|trade.?off)\b/i.test(
      lower
    )
  ) {
    return 'compare';
  }
  if (
    /\b(in short|briefly|tl;?dr|one line|1 line|quick answer|short answer|summarize|summary|concise)\b/i.test(
      lower
    )
  ) {
    return 'short';
  }
  if (
    /\b(in depth|deep dive|advanced|expert|technical proof|architecture|rigorous|research grade|formal)\b/i.test(
      lower
    )
  ) {
    return 'expert';
  }
  return 'balanced';
}

/**
 * Selects optimal thinking depth so easy questions respond fast while
 * tricky reasoning, comparisons, math, and accuracy-critical topics think deeper.
 */
export function pickOptimalThinkingLevel(params: {
  mode: string;
  prompt: string;
  isCodingTask?: boolean;
  hasSearch?: boolean;
}): OptimalThinkingDepth {
  const { mode, prompt, isCodingTask, hasSearch } = params;
  const lower = String(prompt || '').trim().toLowerCase();

  if (mode === 'deep-research' || mode === 'council') return 'high';
  if (isCodingTask) return 'medium';

  const isAccuracyCritical =
    /\b(calculate|solve|equation|proof|probability|percentage|interest|loan|emi|tax|salary|dosage|symptom|medicine|legal|law|contract|compare|vs\.?|versus|difference between|why does|how does|debug|root cause|fact check|verify|accurate|true or false|myth)\b/i.test(
      lower
    );

  const isComplexMultiPart =
    lower.length > 160 ||
    (lower.match(/\?/g) || []).length >= 2 ||
    /\b(explain.*and|step by step|pros and cons|advantages and disadvantages)\b/i.test(lower);

  if (isAccuracyCritical && isComplexMultiPart) return 'high';
  if (isAccuracyCritical || isComplexMultiPart || (hasSearch && lower.length > 65)) return 'medium';
  return 'low';
}

/**
 * Universal instruction block ensuring every answer is efficient, accurate,
 * unmistakably well-structured, and easy for anyone to understand.
 */
export function buildClarityAndAccuracyDirective(style: AnswerStyle): string {
  const styleSpecific: Record<AnswerStyle, string> = {
    simple:
      'STYLE MODE — ULTRA-SIMPLE: Explain so a 12-year-old or complete beginner understands on the first read. Use short everyday sentences, zero heavy jargon, and one vivid real-life analogy.',
    steps:
      'STYLE MODE — STEP-BY-STEP: Lay out clear numbered steps (1, 2, 3...) where each step starts with a bold action verb and explains exactly what to do in one crisp line.',
    example:
      'STYLE MODE — EXAMPLE-FIRST: Teach using 1–2 concrete everyday examples or analogies right after the 1-sentence answer so the idea clicks instantly.',
    compare:
      'STYLE MODE — CLEAR COMPARISON: Include a compact Markdown comparison table (Option | Best For | Key Advantage | Watch-Out) followed by a plain-English "Which should you choose?" line.',
    short:
      'STYLE MODE — QUICK & TIGHT: Give the exact answer in 1 sentence plus at most 3 ultra-short bullet points. Zero fluff.',
    expert:
      'STYLE MODE — EXPERT YET CLEAR: Provide accurate technical depth and nuance, while still opening with a 1-sentence plain-English summary anyone can follow.',
    balanced:
      'STYLE MODE — EXECUTIVE CLARITY & DEPTH: Balance speed, verified accuracy, and publication-grade polish—lead with the key insight, explain the real "why", include concrete data or a vivid example, and flag one practical nuance.',
  };

  return `
UNIVERSAL CLARITY, ACCURACY & PROFESSIONAL DEPTH RULES (MANDATORY):
1. **Executive Answer First**: Open with 1–2 crisp, authoritative, plain-English sentences that answer the exact question immediately—zero warm-up filler (never "Great question!", "Certainly!", "Sure!", or "As an AI...").
2. **Go One Layer Deeper (High Signal, Zero Fluff)**: Explain *how or why it works*, the key cause-and-effect, concrete figures or benchmarks when available, and the real trade-off that makes the answer genuinely useful.
3. **Understandable by Anyone**: Use crisp, clear language. Whenever a technical or specialist term is needed, immediately explain it in plain brackets—e.g. *inflation (when prices rise over time)*.
4. **Publication-Grade Structure**: Organize with clean bold headings, crisp bullets (\`- **Key Idea**: insight + simple explanation\`), and a compact Markdown table when comparing options, stats, or timelines. Include **one relatable example** and **one practical watch-out** where useful.
5. **Accuracy First (Zero Guessing)**: State only verified, accurate facts grounded in live search when available. Double-check math, dates, units, and comparisons before writing. If a live figure is uncertain or unavailable, say so clearly instead of inventing numbers.
6. **Actionable Takeaway**: End with one concise **Takeaway** sentence telling the reader the single most useful insight or next step.
${styleSpecific[style]}`;
}

/**
 * Lightweight zero-latency post-processor that removes robotic AI filler openers
 * and normalizes whitespace for crisp, readable presentation.
 */
export function polishAnswerClarity(rawText: string): string {
  if (!rawText || typeof rawText !== 'string') return '';
  let text = rawText.replace(/\r\n/g, '\n').trim();

  // Remove common robotic greeting/filler openers at the very start
  const fillerOpeners = [
    /^(?:certainly|sure|of course|absolutely|great question|good question|that(?:'s| is) a great question|i(?:'d| would) be happy to help(?: you)?(?: with that)?|here(?:'s| is) (?:a|the) (?:comprehensive |detailed |complete )?(?:breakdown|overview|answer|explanation) of[^:\n]*)[!.:,\s—-]+\n*/i,
    /^as an ai(?: language model| assistant)?[,\s]+(?:i[^.\n]*\.\s*)?/i,
  ];
  for (let i = 0; i < 2; i++) {
    for (const rx of fillerOpeners) {
      text = text.replace(rx, '').trim();
    }
  }

  // Collapse 3+ blank lines to at most 2 newlines for clean scannability
  text = text.replace(/\n{3,}/g, '\n\n');
  return text.trim();
}

/**
 * Generates clear, helpful default follow-up prompts tailored to the question topic.
 */
export function buildAdaptiveFollowUps(topic: string, style: AnswerStyle): string[] {
  const clean = String(topic || 'this topic').trim().slice(0, 56) || 'this topic';
  if (style === 'simple') {
    return [
      `Give me a real-life example of ${clean}`,
      `Break down ${clean} into simple 1-2-3 steps`,
      `Now explain the next useful level of ${clean}`,
    ];
  }
  if (style === 'steps') {
    return [
      `Explain the trickiest step of ${clean} more simply`,
      `What common mistakes should I avoid with ${clean}?`,
      `Give me a quick real-world example of ${clean}`,
    ];
  }
  if (style === 'compare') {
    return [
      `Which option is best for a complete beginner?`,
      `Explain the main difference in one simple analogy`,
      `Give me the total real-world cost or effort breakdown`,
    ];
  }
  return [
    `Explain ${clean} in simpler everyday words`,
    `Turn ${clean} into easy 1-2-3 steps`,
    `Give me a relatable real-life example of ${clean}`,
  ];
}
