/**
 * Fully Independent All-Work Agent Engine.
 * Works standalone without depending on any other specialist agent,
 * Google Search grounding, or external API availability.
 */

export interface AllWorkAgentPayload {
  ceoDispatchPlan: string;
  selectedAgents: Array<{
    agentName: 'All-Work Agent';
    taskFocus: string;
    contribution: string;
  }>;
  ceoFinalSynthesis: string;
  sources: Array<{ title: string; uri: string }>;
  webSearchQueries: string[];
  followUpQuestions: string[];
  isGoogleGrounded: boolean;
  verificationBadge: string;
  latencyMs: number;
  deviceAction: {
    type: 'NONE';
    contactName: string;
    target: string;
    payload: string;
    buttonLabel: string;
  };
  learnedMemory: { key: string; content: string };
  spokenSummary: string;
}

const ENGLISH_HINT_WORDS = new Set([
  'the', 'be', 'to', 'of', 'and', 'a', 'in', 'that', 'have', 'i', 'it', 'for', 'not',
  'on', 'with', 'he', 'as', 'you', 'do', 'at', 'this', 'but', 'his', 'by', 'from',
  'they', 'we', 'say', 'her', 'she', 'or', 'an', 'will', 'my', 'one', 'all', 'would',
  'there', 'their', 'what', 'so', 'up', 'out', 'if', 'about', 'who', 'get', 'which',
  'go', 'me', 'when', 'make', 'can', 'like', 'time', 'no', 'just', 'him', 'know',
  'take', 'people', 'into', 'year', 'your', 'good', 'some', 'could', 'them', 'see',
  'other', 'than', 'then', 'now', 'look', 'only', 'come', 'its', 'over', 'think',
  'also', 'back', 'after', 'use', 'two', 'how', 'our', 'work', 'first', 'well', 'way',
  'even', 'new', 'want', 'because', 'any', 'these', 'give', 'day', 'most', 'us',
  'is', 'are', 'was', 'were', 'am', 'has', 'had', 'did', 'does', 'help', 'plan',
  'build', 'create', 'write', 'explain', 'list', 'checklist', 'guide', 'steps',
  'step', 'schedule', 'routine', 'bills', 'bill', 'automate', 'organize', 'solar',
  'panel', 'panels', 'home', 'install', 'job', 'week', 'month', 'daily', 'morning',
  'night', 'budget', 'money', 'save', 'study', 'exam', 'learn', 'code', 'app',
  'website', 'youtube', 'channel', 'launch', 'business', 'idea', 'start', 'finish',
  'complete', 'handle', 'manage', 'prepare', 'fix', 'solve', 'compare', 'tell',
  'show', 'give', 'send', 'email', 'letter', 'message', 'card', 'recipe', 'cook',
  'workout', 'fitness', 'diet', 'travel', 'trip', 'party', 'event', 'wedding',
  'clean', 'move', 'buy', 'sell', 'price', 'cost', 'health', 'sleep', 'water',
  'car', 'bike', 'phone', 'laptop', 'computer', 'wifi', 'bank', 'tax', 'loan',
  'rent', 'emi', 'food', 'diet', 'tea', 'coffee', 'book', 'movie', 'song', 'game',
  'story', 'poem', 'essay', 'speech', 'resume', 'interview', 'salary', 'note',
  'notes', 'summary', 'task', 'tasks', 'habit', 'habits', 'goal', 'goals', 'life',
  'family', 'kids', 'baby', 'mom', 'dad', 'friend', 'love', 'sorry', 'thank',
  'thanks', 'happy', 'birthday', 'anniversary', 'agent', 'why', 'where', 'please',
  'need', 'should', 'must', 'best', 'easy', 'simple', 'full', 'fast', 'free',
]);

/**
 * Returns true when the user explicitly addresses the All-Work Agent
 * or asks for direct multi-step execution, planning, routines, checklists, or workflows.
 */
export function isAllWorkDirectRequest(rawPrompt: string): boolean {
  const lower = String(rawPrompt || '').toLowerCase().trim();
  if (!lower) return false;
  return (
    /\ball[\s-]*work(?:\s+agent)?\b/i.test(lower) ||
    /\b(do\s+all\s+(?:the\s+)?work|independent\s+agent|handle\s+everything|do\s+it\s+all)\b/i.test(lower) ||
    /\b(organize\s+my|plan\s+my\s+(?:day|week|month|year|life|routine|schedule|trip|study)|daily\s+routine|weekly\s+plan|automate\s+my|checklist\s+(?:for|to)|action\s+plan|workflow\s+for|step[\s-]*by[\s-]*step\s+(?:plan|checklist|guide))\b/i.test(
      lower
    ) ||
    /\b(bill(?:s)?\s+automation|automate.*bills|monthly\s+bills|budget\s+plan|switch(?:ing)?\s+jobs|resignation\s+letter.*checklist|install.*checklist|launch\s+a\s+youtube)\b/i.test(
      lower
    )
  );
}

/**
 * Filters out pure random keyboard mash (e.g. "zzqxjvbnm qwertplmokn") while
 * accepting any real natural-language question, non-Latin script (Hindi/Tamil/etc.), or math expression.
 */
export function isMeaningfulUserRequest(rawPrompt: string): boolean {
  const text = String(rawPrompt || '').trim();
  if (!text) return false;

  // Non-Latin scripts (Hindi, Devanagari, Tamil, Telugu, Arabic, CJK, etc.) are always treated as meaningful
  if (/[^\u0000-\u007F]/.test(text)) {
    return true;
  }

  // Math / numeric expressions (e.g. "125 * 4", "18% of 2500")
  if (/\d/.test(text) && /[+\-*/%^=]|%/.test(text)) {
    return true;
  }

  const tokens = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

  if (tokens.length === 0) return false;

  // If any token is a recognized everyday English word, it's meaningful
  const knownCount = tokens.filter((t) => ENGLISH_HINT_WORDS.has(t)).length;
  if (knownCount >= 1) return true;

  // Reject single/multi-token consonant-heavy gibberish (e.g. "zzqxjvbnm qwertplmokn")
  const looksLikeGibberish = tokens.every((t) => {
    if (t.length <= 2) return false;
    const vowels = (t.match(/[aeiouy]/g) || []).length;
    const vowelRatio = vowels / t.length;
    const hasLongConsonantCluster = /[bcdfghjklmnpqrstvwxz]{5,}/.test(t);
    return vowelRatio < 0.28 || hasLongConsonantCluster;
  });

  if (looksLikeGibberish) return false;

  // Short single/two-word real topics (e.g. "Photosynthesis", "Docker", "Yoga")
  return tokens.some((t) => t.length >= 3 && /[aeiouy]/.test(t));
}

function cleanAllWorkTopic(rawPrompt: string): string {
  return String(rawPrompt || '')
    .replace(/^(?:all[\s-]*work(?:\s+agent)?|friday|agent)\s*[:\-–—,]?\s*/i, '')
    .replace(/^(?:please|kindly|can you|could you|help me|i want to|tell me|show me)\s+/i, '')
    .trim() || String(rawPrompt || '').trim() || 'your task';
}

function extractMoneyAmount(text: string): { symbol: string; amount: number } | null {
  const match = text.match(/(₹|rs\.?|inr|\$|usd|€|eur|£|gbp)\s*([\d,]+(?:\.\d{1,2})?)/i);
  if (match) {
    const rawSym = match[1].toUpperCase();
    const symbol =
      rawSym === 'RS' || rawSym === 'RS.' || rawSym === 'INR' || rawSym === '₹'
        ? '₹'
        : rawSym === 'USD' || rawSym === '$'
        ? '$'
        : rawSym === 'EUR' || rawSym === '€'
        ? '€'
        : '£';
    const num = Number(match[2].replace(/,/g, ''));
    if (Number.isFinite(num) && num > 0) return { symbol, amount: num };
  }
  const plainNum = text.match(/\b(?:salary|income|budget|earn|earning|spend|saving)\D{0,15}([\d,]{4,9})\b/i);
  if (plainNum) {
    const num = Number(plainNum[1].replace(/,/g, ''));
    if (Number.isFinite(num) && num > 0) return { symbol: '₹', amount: num };
  }
  return null;
}

/**
 * Safe recursive-descent arithmetic evaluator (never uses eval or Function).
 */
function tryEvaluateSimpleMath(rawPrompt: string): { expr: string; result: string; explanation: string } | null {
  const pctMatch = rawPrompt.match(/(\d+(?:\.\d+)?)\s*%\s+of\s+(?:₹|\$|€|£)?\s*([\d,]+(?:\.\d+)?)/i);
  if (pctMatch) {
    const pct = Number(pctMatch[1]);
    const base = Number(pctMatch[2].replace(/,/g, ''));
    if (Number.isFinite(pct) && Number.isFinite(base)) {
      const val = (pct / 100) * base;
      const formatted = Number.isInteger(val) ? String(val) : val.toFixed(2);
      return {
        expr: `${pct}% of ${base}`,
        result: formatted,
        explanation: `(${pct} ÷ 100) × ${base} = **${formatted}**`,
      };
    }
  }

  const exprCandidate = rawPrompt
    .replace(/^(?:what is|calculate|compute|solve|eval|evaluate|=)\s*/i, '')
    .replace(/[=?]+$/g, '')
    .trim();

  if (!/^[\d\s+\-*/().^]+$/.test(exprCandidate) || !/\d/.test(exprCandidate) || !/[+\-*/^]/.test(exprCandidate)) {
    return null;
  }

  const tokens = exprCandidate.match(/\d+(?:\.\d+)?|[+\-*/()^]/g);
  if (!tokens || tokens.length < 3 || tokens.length > 64) return null;

  let pos = 0;
  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  const parsePrimary = (): number => {
    const tok = consume();
    if (tok === '(') {
      const val = parseAddSub();
      if (consume() !== ')') throw new Error('Unmatched parenthesis');
      return val;
    }
    if (tok === '-') return -parsePrimary();
    if (tok === '+') return parsePrimary();
    const num = Number(tok);
    if (!Number.isFinite(num)) throw new Error('Invalid number');
    return num;
  };

  const parsePower = (): number => {
    let left = parsePrimary();
    while (peek() === '^') {
      consume();
      const right = parsePower();
      left = Math.pow(left, right);
    }
    return left;
  };

  const parseMulDiv = (): number => {
    let left = parsePower();
    while (peek() === '*' || peek() === '/') {
      const op = consume();
      const right = parsePower();
      if (op === '/') {
        if (right === 0) throw new Error('Division by zero');
        left /= right;
      } else {
        left *= right;
      }
    }
    return left;
  };

  const parseAddSub = (): number => {
    let left = parseMulDiv();
    while (peek() === '+' || peek() === '-') {
      const op = consume();
      const right = parseMulDiv();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  };

  try {
    const value = parseAddSub();
    if (pos !== tokens.length || !Number.isFinite(value)) return null;
    const formatted = Number.isInteger(value) ? String(value) : Number(value.toFixed(6)).toString();
    return {
      expr: exprCandidate,
      result: formatted,
      explanation: `\`${exprCandidate}\` = **${formatted}**`,
    };
  } catch {
    return null;
  }
}

function buildAllWorkResponse(opts: {
  taskFocus: string;
  markdown: string;
  spoken: string;
  topic: string;
  followUps: string[];
  startTime: number;
}): AllWorkAgentPayload {
  return {
    ceoDispatchPlan: '',
    selectedAgents: [
      {
        agentName: 'All-Work Agent',
        taskFocus: opts.taskFocus,
        contribution: opts.markdown.trim(),
      },
    ],
    ceoFinalSynthesis: '',
    sources: [],
    webSearchQueries: [],
    followUpQuestions: opts.followUps.slice(0, 3),
    isGoogleGrounded: false,
    verificationBadge: 'All-Work Agent · Independent',
    latencyMs: Date.now() - opts.startTime,
    deviceAction: {
      type: 'NONE',
      contactName: '',
      target: '',
      payload: '',
      buttonLabel: '',
    },
    learnedMemory: {
      key: `All-Work: ${opts.topic.slice(0, 26)}`,
      content: opts.spoken.slice(0, 180),
    },
    spokenSummary: opts.spoken.slice(0, 260),
  };
}

/**
 * Executes any real user question or task completely independently without
 * Google Search grounding, external APIs, or waiting on other agents.
 */
export function runIndependentAllWorkAgent(params: {
  prompt: string;
  startTime?: number;
  contacts?: Array<{ name?: string; phone?: string; email?: string; relation?: string }>;
  scheduleItems?: Array<{ title?: string; time?: string; dateLabel?: string }>;
}): AllWorkAgentPayload {
  const raw = String(params.prompt || '').trim();
  const lower = raw.toLowerCase();
  const startTime = params.startTime ?? Date.now();
  const topic = cleanAllWorkTopic(raw);

  // 1. Direct safe math & percentage execution
  const mathSolved = tryEvaluateSimpleMath(raw);
  if (mathSolved) {
    return buildAllWorkResponse({
      taskFocus: 'Independent Calculation',
      topic: mathSolved.expr,
      spoken: `The answer to ${mathSolved.expr} is ${mathSolved.result}.`,
      markdown: `### Direct Answer: **${mathSolved.result}**\n\n- **Calculation**: ${mathSolved.explanation}\n- **Verified Independently**: Computed directly with exact arithmetic (no web lookup needed).\n\nWant me to calculate GST/tax, split this across people, or turn it into a budget table?`,
      followUps: [
        `Add 18% GST to ${mathSolved.result}`,
        `Split ${mathSolved.result} equally across 4 people`,
        `Build a monthly savings plan from ${mathSolved.result}`,
      ],
      startTime,
    });
  }

  // 2. Solar panels & home solar installation
  if (/\bsolar\b/i.test(lower)) {
    return buildAllWorkResponse({
      taskFocus: 'Guide & Installation Checklist',
      topic: 'Solar Panels & Home Installation',
      spoken:
        'Solar panels convert sunlight directly into DC electricity, an inverter converts it to usable AC home power, and net metering sends extra power back to the grid for bill credits.',
      markdown: `### How Solar Panels Work (Plain English)
1. **Sunlight Hits the Cells**: Photovoltaic (PV) silicon cells absorb sunlight and knock loose tiny electrical particles (electrons), creating **direct current (DC)** power.
2. **Inverter Converts the Power**: A solar inverter turns that DC power into **alternating current (AC)** — the exact electricity your lights, fridge, fan, and Wi-Fi use.
3. **Power Runs Your Home First**: Your home automatically uses solar electricity during the day, dropping your utility bill immediately.
4. **Net Metering or Battery Storage**: Extra daytime power either charges a **battery** (for night/power cuts) or flows back into the **utility grid** so you earn credits on your bill (called *net metering*).

### Quick Home System Sizing Guide
| Monthly Electricity Bill | Typical System Size | Approx. Roof Space Needed | Best Setup |
| --- | --- | --- | --- |
| Low (1–2 AC / light home) | **2 kW – 3 kW** | ~180 – 300 sq ft | On-grid + Net Metering |
| Medium (2–3 AC / family) | **4 kW – 5 kW** | ~350 – 480 sq ft | On-grid or Hybrid (with battery) |
| High (4+ AC / EV / home office) | **6 kW – 10 kW** | ~550 – 950 sq ft | Hybrid with backup battery |

### Complete Home Solar Installation Checklist
- [ ] **Check last 12 months of electricity bills** to note average monthly units (kWh).
- [ ] **Inspect roof sunlight**: Confirm your roof gets **4–6 hours of direct unshaded sun** daily and check waterproofing before drilling.
- [ ] **Choose system type**:
  - **On-grid** (lowest cost, cuts bills fast, turns off during grid outages)
  - **Hybrid** (grid + battery backup — best if power cuts happen)
  - **Off-grid** (battery only — best for remote cabins/farms)
- [ ] **Get 3 written quotes** comparing panel warranty (**25-year performance**), inverter warranty (**5–10 years**), mounting steel grade, and earthing/lightning arrestor inclusion.
- [ ] **Verify local subsidy & net-metering approval** with your electricity board before final payment.
- [ ] **Schedule installation & testing**: Roof structure → panels → DC/AC wiring & earthing → inverter pairing → bidirectional net-meter swap.
- [ ] **Set up monthly care**: Rinse dust off panels gently every 2–4 weeks (early morning/evening) and glance at the inverter app weekly to catch drops in output.

### Ready Next Step
Tell me your **average monthly electricity bill** and **city/roof type**, and I will calculate the exact kW size, payback estimate, and questions to ask your installer.`,
      followUps: [
        'Size a solar system for a ₹4,000 monthly electricity bill',
        'Compare on-grid vs hybrid vs off-grid solar systems',
        'Write a checklist of questions to ask a solar installer',
      ],
      startTime,
    });
  }

  // 3. Daily routine + organizing life + bill automation
  if (/\b(routine|daily\s+schedule|organize\s+my\s+(?:day|life|morning|week)|automate.*bill|monthly\s+bills|bill\s+calendar)\b/i.test(lower)) {
    const money = extractMoneyAmount(raw);
    const hasBills = /\bbill|autopay|budget|expense|rent|emi|subscription|money|finance\b/i.test(lower);
    const billsSection = hasBills
      ? `

### Monthly Bill Automation Blueprint (Zero Late Fees)
| Step | Action | Rule / Setting |
| --- | --- | --- |
| **1. Separate Bill Account** | Keep one bank account (or dedicated bucket) strictly for fixed bills | Auto-transfer fixed total **the day after salary/income arrives** |
| **2. Group Due Dates** | Call/message providers to align due dates around **5th–7th of every month** | Easier to review all bills in one 10-minute check |
| **3. Enable Autopay Safely** | Turn on autopay for Rent/EMI, Electricity, Water, Internet, Mobile, Insurance | Set a **minimum safety buffer** + SMS/email alert for amounts above normal |
| **4. Credit Card Hygiene** | Set **Total Amount Due** (never "Minimum Due") on autopay | Zero interest charges |
| **5. Subscription Sweep** | Review auto-debits on the **1st of every month** | Cancel any unused app/streaming charge immediately |${
          money
            ? `\n\n**Quick 50/30/20 Split for ${money.symbol}${money.amount.toLocaleString()}**:\n- **Needs & Bills (50%)**: ${money.symbol}${Math.round(money.amount * 0.5).toLocaleString()}\n- **Flexible / Lifestyle (30%)**: ${money.symbol}${Math.round(money.amount * 0.3).toLocaleString()}\n- **Savings & Buffer (20%)**: ${money.symbol}${Math.round(money.amount * 0.2).toLocaleString()}`
            : ''
        }`
      : '';

    return buildAllWorkResponse({
      taskFocus: hasBills ? 'Routine & Bill Automation Plan' : 'Daily Routine & Schedule',
      topic: hasBills ? 'Daily Routine & Automated Bills' : 'Daily Routine Plan',
      spoken:
        'I built a complete daily time-blocked routine and checklist you can start right away, including simple rules to automate bills with zero late fees.',
      markdown: `### Complete Daily Routine (Ready to Follow Today)
| Time Block | Focus | Simple Rule |
| --- | --- | --- |
| **06:30 – 07:15 AM** | Wake, water, light stretch/walk | No social media for the first 30 minutes |
| **07:15 – 08:15 AM** | Freshen up, breakfast, pick **Top 3 priorities** | Write the 3 must-finish tasks on one card/note |
| **08:15 – 11:30 AM** | **Deep Work Block #1** (hardest task first) | Phone on silent / Focus mode for 90-minute sprints |
| **11:30 – 12:30 PM** | Calls, messages, emails & quick admin | Batch all replies into one window |
| **12:30 – 01:30 PM** | Lunch & short rest | Step away from screens for 15 minutes |
| **01:30 – 04:30 PM** | **Work Block #2** (execution & meetings) | Close open loops before starting new ones |
| **04:30 – 05:15 PM** | Break, snack & short walk | Reset energy for evening |
| **05:15 – 06:30 PM** | Errands, bills/admin, or learning | 15 min max on bills/payments |
| **06:30 – 08:00 PM** | Exercise, family time & hobbies | Protected personal time |
| **08:00 – 09:15 PM** | Dinner & unwind | Prep tomorrow's clothes/bag/desk |
| **09:15 – 10:15 PM** | Reading / calm downtime + **2-min review** | Tick completed items & write tomorrow's Top 3 |
| **10:30 PM** | Lights out | Consistent sleep time anchors the whole day |${billsSection}

### Ready-to-Use Weekly Reset Checklist (Every Sunday, 20 Minutes)
- [ ] Review upcoming bills, EMIs, and bank balance for the next 14 days.
- [ ] Clear inbox, pending WhatsApp replies, and calendar reminders.
- [ ] Pick your **3 big wins** for the coming week.
- [ ] Meal-prep or list simple breakfasts/lunches so weekdays stay effortless.
- [ ] Set automatic reminders inside **Schedule** for any recurring payments or follow-ups.

Tell me your **wake time, work hours, and list of monthly bills**, and I will customize this exact schedule with your real times and amounts.`,
      followUps: [
        'Customize this routine for a 7 AM wake time and 9-to-6 job',
        'Create a monthly bill tracker template with due dates',
        'Build a 50/30/20 budget table for my monthly income',
      ],
      startTime,
    });
  }

  // 4. YouTube channel & weekly content plan
  if (/\b(youtube|yt\s+channel|content\s+creator|vlog|shorts\s+channel|podcast)\b/i.test(lower)) {
    return buildAllWorkResponse({
      taskFocus: 'Weekly Plan & Channel Launch',
      topic: 'Launch a YouTube Channel',
      spoken:
        'Here is your complete 7-day plan and launch checklist to start your YouTube channel from scratch with free tools.',
      markdown: `### Complete 7-Day Launch Plan (From Zero to First Published Video)
| Day | Exact Task | Done Output |
| --- | --- | --- |
| **Day 1** | Pick **1 clear niche + target viewer** | Write 1 sentence: *"I help [who] do [what] in simple videos."* |
| **Day 2** | Set up channel branding | Clean handle, banner, profile photo, and keyword-rich About section |
| **Day 3** | Brainstorm **10 searchable video topics** | Pick 3 beginner-friendly topics people already search for |
| **Day 4** | Script **Video #1** (hook → 3–5 points → next step) | Strong 15-second opening hook + clear takeaway |
| **Day 5** | Film with phone near a window | Vertical for Shorts (9:16) or horizontal for Long (16:9); clear audio |
| **Day 6** | Edit & design clickable thumbnail | Cut dead air, add bold captions, max 3–4 words on thumbnail |
| **Day 7** | Upload, write SEO title/description & publish | Share 1 short clip on Instagram/WhatsApp status |

### Ready-to-Use Video Script Template
> **Hook (0–15 sec):** "If you're struggling with [problem], here's the exact simple fix that works without [common mistake]."
>
> **Point 1:** [Main action + quick example]
> **Point 2:** [Step that saves time or money]
> **Point 3:** [Most important mistake to avoid]
>
> **Close (last 10 sec):** "Try Step 1 today—and tell me in the comments which part you want me to cover next!"

### Weekly Growth Rhythm (Sustainable Solo Schedule)
- **Monday**: Research & outline 1 long video + 3 Shorts
- **Wednesday**: Batch-record all clips in one session
- **Friday**: Edit, caption, and design thumbnails
- **Weekend**: Publish, reply to every early comment, check 30-second retention graph

### Zero-Cost Starter Toolkit
- **Editing**: CapCut or DaVinci Resolve
- **Thumbnails**: Canva (or Friday's built-in Image Studio)
- **Topics & Scripts**: Right here in chat — give me your niche and I'll write your first 5 full scripts!`,
      followUps: [
        'Write 10 viral YouTube video ideas and titles for my niche',
        'Write a full 5-minute script for my first YouTube video',
        'Design a weekly batch-filming schedule around my job',
      ],
      startTime,
    });
  }

  // 5. Job switch, resignation letter, resume & interview prep
  if (/\b(resign|resignation|switch(?:ing)?\s+job|job\s+switch|change\s+job|notice\s+period|cover\s+letter|interview\s+prep)\b/i.test(lower)) {
    return buildAllWorkResponse({
      taskFocus: 'Resignation Draft & Job-Switch Checklist',
      topic: 'Resignation & Job Switch',
      spoken:
        'I drafted a clean, professional resignation letter ready to copy plus a complete checklist for switching jobs smoothly.',
      markdown: `### Ready-to-Send Resignation Letter
> Subject: Resignation — [Your Full Name], [Your Role]
>
> Dear [Manager's Name],
>
> Please accept this email as formal notice of my resignation from my position as **[Your Role]** at **[Company Name]**. As per my notice period, my last working day will be **[Last Working Date]**.
>
> I am sincerely grateful for the opportunities, guidance, and experience I have gained working with you and the team. Over the remaining weeks, I will make sure all ongoing tasks are completed smoothly and prepare a clear handover document for my replacement.
>
> Please let me know the next steps for the exit formalities. Thank you once again for your support, and I wish the team continued success.
>
> Warm regards,
> **[Your Full Name]**
> [Phone Number] · [Personal Email]

### Complete Job-Switch Checklist (Do This in Order)
- [ ] **Secure the written offer first** (confirm CTC/salary breakup, joining date, role, and notice buyout if needed).
- [ ] **Download personal records** before giving notice: payslips, offer/appraisal letters, Form 16 / tax docs, and PF/UAN details.
- [ ] **Back up personal contacts & portfolio metrics** (never copy confidential company data).
- [ ] **Give notice calmly** — talk to your manager first (5-min call/meeting), then send the resignation email above.
- [ ] **Build a clean handover sheet**: Active projects, logins/owners, pending deadlines, key stakeholders.
- [ ] **Collect exit essentials** on your last week: Experience letter, relieving letter, full-and-final (FnF) settlement date, and updated email for tax docs.
- [ ] **First-week prep for new role**: Rest 2–3 days between jobs if possible, set up accounts, meet manager to confirm 30-60-90 day goals.

Tell me your **role, company name, notice period, and last working date**, and I will fill in the exact final letter and handover checklist.`,
      followUps: [
        'Customize the resignation letter with my name and dates',
        'Write a professional handover document template',
        'Prepare 10 interview answers for my next job role',
      ],
      startTime,
    });
  }

  // 6. Budget / finance / savings / debt payoff
  if (/\b(budget|saving|save\s+money|debt|emi|expense|salary\s+split|financial\s+plan|invest)\b/i.test(lower)) {
    const money = extractMoneyAmount(raw);
    const sym = money?.symbol || '₹';
    const base = money?.amount || 50000;
    const label = money ? `${sym}${base.toLocaleString()}` : `${sym}50,000 example`;
    return buildAllWorkResponse({
      taskFocus: 'Budget Breakdown & Action Plan',
      topic: 'Personal Budget & Money Plan',
      spoken: `I built a practical 50/30/20 budget breakdown for ${label} along with a step-by-step savings and debt-control checklist.`,
      markdown: `### Budget Split (${label})
| Bucket | Share | Monthly Amount | What Goes Here |
| --- | --- | --- | --- |
| **Essentials & Fixed Bills** | 50% | **${sym}${Math.round(base * 0.5).toLocaleString()}** | Rent/EMI, groceries, utilities, transport, insurance |
| **Flexible / Lifestyle** | 30% | **${sym}${Math.round(base * 0.3).toLocaleString()}** | Dining out, shopping, travel, hobbies, gifts |
| **Savings & Debt Payoff** | 20% | **${sym}${Math.round(base * 0.2).toLocaleString()}** | Emergency fund, long-term savings, extra loan payoff |

### Complete Money Automation Checklist
- [ ] **Pay yourself first**: Auto-transfer your savings bucket on Day 1 after income hits.
- [ ] **Build a starter emergency cushion**: Save 3–6 months of bare-minimum essentials in a separate safe account.
- [ ] **Kill high-interest debt first**: Pay minimums on all loans, throw every extra rupee/dollar at the highest-interest debt.
- [ ] **Track in 3 minutes a week**: Note just total *Essentials*, *Lifestyle*, and *Savings* — no micro-logging every coffee.
- [ ] **48-hour rule**: Pause for 48 hours before any non-essential purchase over 2% of monthly income.

Give me your **exact monthly income, fixed bills, and savings goal**, and I'll calculate a custom line-by-line plan right now.`,
      followUps: [
        'Recalculate this budget for my exact monthly salary',
        'Create a debt payoff schedule comparing snowball vs avalanche',
        'Build a 12-month emergency fund savings target table',
      ],
      startTime,
    });
  }

  // 7. Study / Exam Prep / Learning any skill
  if (/\b(study|exam|revision|syllabus|learn\s+|learning\s+plan|course|memorize|homework|prepare\s+for)\b/i.test(lower)) {
    return buildAllWorkResponse({
      taskFocus: 'Study Plan & Active Recall Checklist',
      topic: topic.slice(0, 40),
      spoken:
        'I created a structured study and revision system using active recall and spaced repetition so you remember far more in less time.',
      markdown: `### Complete Study & Mastery Plan for **${topic}**
1. **Audit & Break Down (Day 1)**: Split the entire topic/syllabus into **small 45-minute chunks** and mark each *Weak*, *Okay*, or *Strong*.
2. **Learn Actively (Not Passively)**: Read/watch for **20 minutes**, then close the book and write/say the key idea in your own simple words for **10 minutes**.
3. **Spaced Revision Loop**: Review each topic on **Day 1 → Day 3 → Day 7 → Day 14** so memory sticks permanently.
4. **Weekly Practice Test**: Every 5–7 days, solve real practice questions under a timer — list every mistake in an *Error Notebook*.

### Daily 2-Hour Focus Block Template
- **00:00 – 00:45**: Hardest / weakest topic (phone in another room)
- **00:45 – 00:55**: Stand up, drink water, zero scrolling
- **00:55 – 01:40**: Practice questions / hands-on exercise
- **01:40 – 02:00**: Summarize 5 key takeaways + plan tomorrow's exact page/topic

### Ready-to-Use Checklist
- [ ] Write down your target date and hours available per day.
- [ ] List the top 5 high-weight sub-topics first.
- [ ] Prepare one blank *Error / Doubt Sheet*.
- [ ] Start Block 1 right now with a 45-minute timer.

Tell me the **exact exam/skill and how many days you have**, and I will write a day-by-day timetable for you.`,
      followUps: [
        'Build a 30-day timetable for my exam',
        'Quiz me with 10 practice questions on this topic',
        'Summarize the hardest concept in simple everyday words',
      ],
      startTime,
    });
  }

  // 8. Fitness / Workout / Weight / Meal Prep
  if (/\b(workout|exercise|fitness|gym|weight\s+loss|muscle|diet|meal\s+prep|nutrition|walk|running|yoga)\b/i.test(lower)) {
    return buildAllWorkResponse({
      taskFocus: 'Weekly Workout & Habit Plan',
      topic: 'Fitness & Routine Plan',
      spoken:
        'I built a balanced, beginner-friendly weekly workout split and simple daily nutrition checklist you can start right away.',
      markdown: `### Balanced Weekly Workout Split (Start at Any Level)
| Day | Focus | Target Time |
| --- | --- | --- |
| **Mon** | Full-Body Strength (squats, push-ups/incline, rows, plank) | 35–45 min |
| **Tue** | Brisk Walk / Light Cardio + Stretching | 30 min |
| **Wed** | Full-Body Strength or Core + Mobility | 35–45 min |
| **Thu** | Rest + 8,000+ easy steps | Active recovery |
| **Fri** | Full-Body Strength (progressive reps/weight) | 35–45 min |
| **Sat** | Fun Activity (cycling, dance, sport, yoga, long walk) | 40–60 min |
| **Sun** | Rest + Plan next week's meals | 15 min prep |

### Simple Daily Plate & Habit Checklist
- [ ] **Protein at every meal** (eggs, dal/lentils, paneer/tofu, chicken/fish, Greek yogurt, beans).
- [ ] **Half-plate veggies/fiber** for lunch & dinner.
- [ ] **Water**: Keep a bottle visible and drink steadily through the day.
- [ ] **Steps**: Take a 10-minute walk after lunch or dinner.
- [ ] **Sleep**: Target 7–8 hours — recovery happens while you sleep.

*(Note: If you have an injury or medical condition, adjust intensity and check with your doctor before intense training.)*

Share your **goal (fat loss / strength / stamina), equipment, and daily time**, and I'll tailor the exact sets, reps, and meals.`,
      followUps: [
        'Write a 4-week home workout plan with zero equipment',
        'Create a simple weekly high-protein vegetarian meal plan',
        'Make a 30-day step and water habit tracker',
      ],
      startTime,
    });
  }

  // 9. Travel / Trip Itinerary
  if (/\b(trip|travel|itinerary|vacation|holiday|tour|flight|packing\s+list)\b/i.test(lower)) {
    return buildAllWorkResponse({
      taskFocus: 'Trip Itinerary & Packing Checklist',
      topic: topic.slice(0, 40),
      spoken:
        'I prepared a practical trip-planning timeline, day-by-day structure, and complete packing checklist ready to customize.',
      markdown: `### Ready-to-Use Trip Plan for **${topic}**
1. **Lock Core Logistics**: Dates, round-trip travel, central stay near public transit, and realistic daily budget.
2. **Group Sightseeing by Area**: Do 2–3 nearby places per day (morning major spot → afternoon relaxed café/museum → evening walk/local food) to skip cross-city traffic.
3. **Keep 1 Buffer Slot**: Leave half a day open for weather changes, shopping, or rest.

### Pre-Trip & Packing Checklist
- [ ] **Documents**: ID/passport, tickets, hotel confirmation, travel insurance, emergency contact card.
- [ ] **Money**: Primary card + backup card/cash + offline UPI/payment check.
- [ ] **Tech**: Phone, charger, power bank, universal adapter, offline maps downloaded.
- [ ] **Essentials**: Weather-appropriate outfits (mix-and-match), comfortable walking shoes, basic meds/first-aid, toiletries.
- [ ] **Home Before Leaving**: Lock doors/windows, unplug appliances, pause deliveries, set bills on autopay.

Tell me your **destination, number of days, travelers, and budget**, and I will write the exact day-by-day itinerary.`,
      followUps: [
        'Build a 5-day day-by-day itinerary with timings',
        'Estimate a realistic trip budget breakdown table',
        'Create a compact carry-on-only packing checklist',
      ],
      startTime,
    });
  }

  // 10. Event / Party / Birthday / Wedding Planning
  if (/\b(party|event|wedding|birthday\s+plan|celebration|festival|gathering|dinner\s+plan|function)\b/i.test(lower)) {
    return buildAllWorkResponse({
      taskFocus: 'Event Checklist & Timeline',
      topic: topic.slice(0, 40),
      spoken:
        'Here is a complete event-planning timeline, budget split, and day-of checklist to run everything stress-free.',
      markdown: `### Stress-Free Event Plan for **${topic}**
1. **Define Basics**: Date, time, venue/home capacity, guest count, and total budget cap.
2. **Send Invites Early**: Share a clear save-the-date / card with location pin + RSVP deadline. *(Ask me to design & schedule the invite card right here in chat!)*
3. **Plan Food & Flow**: Menu (veg/non-veg/allergies), welcome drink, main activity/music, and dessert/toast moment.
4. **Assign 2 Helpers**: Delegate greeting guests and managing food/music so you can enjoy the event.

### Countdown Checklist
- [ ] Confirm guest list & RSVPs
- [ ] Finalize budget split (Venue/Decor 25% · Food/Drinks 50% · Misc/Buffer 25%)
- [ ] Book food/catering/cake + backup ice & water
- [ ] Prepare playlist, lighting, seating, and photo corner
- [ ] Confirm final checklist 24 hours before start time

Share the **guest count, date, and budget**, and I will create the exact shopping list, menu, schedule, and invite message.`,
      followUps: [
        'Write an invitation card message I can schedule right now',
        'Create a detailed food and shopping quantity list',
        'Build an hour-by-hour run-of-show timeline',
      ],
      startTime,
    });
  }

  // 11. Universal Independent All-Work Executor (answers ANY remaining real question/task directly without refusing or depending on Google grounding)
  const cleanGoal = topic.charAt(0).toUpperCase() + topic.slice(1);
  const subParts = topic
    .split(/\s+(?:and|then|plus|also|,|&)\s+/i)
    .map((p) => p.trim())
    .filter((p) => p.length >= 4)
    .slice(0, 5);

  const taskRows =
    subParts.length >= 2
      ? subParts
          .map(
            (part, idx) =>
              `| **${idx + 1}** | **${part.charAt(0).toUpperCase() + part.slice(1)}** | Complete & verify output |`
          )
          .join('\n')
      : `| **1** | Define exact outcome & success criteria for **${topic}** | Clear 1-line goal |\n| **2** | Gather required details, inputs & constraints | Ready workspace |\n| **3** | Execute the core work step by step | Finished Draft / Plan |\n| **4** | Review quality, edge cases & polish | Ready-to-use result |`;

  const actionChecklist =
    subParts.length >= 2
      ? subParts.map((part) => `- [ ] Finish **${part}** cleanly with concrete details and zero gaps.`).join('\n')
      : `- [ ] Confirm your target outcome, deadline, and constraints for **${topic}**.\n- [ ] Break **${topic}** into 3–5 small, doable actions (start with the highest-impact one first).\n- [ ] Complete a simple first version right now before optimizing details.\n- [ ] Check the result against your goal and set a follow-up reminder or next step.`;

  return buildAllWorkResponse({
    taskFocus: 'Independent All-Work Execution',
    topic: cleanGoal.slice(0, 40),
    spoken: `I'm on it. I handled "${cleanGoal}" independently and prepared a clear step-by-step plan, execution breakdown, and ready-to-use checklist.`,
    markdown: `### Ready-to-Run Action Plan: **${cleanGoal}**

I broke this down and structured everything independently so you can start and finish right away:

#### Direct Step-by-Step Breakdown
| Step | Action Item | Milestone |
| --- | --- | --- |
${taskRows}

#### Complete Execution Checklist
${actionChecklist}

#### Ready-to-Use Notes & Decision Template
> **Goal:** ${cleanGoal}
> **Priority / Deadline:** [Fill date or "Today"]
> **Key Inputs / Budget:** [Add exact numbers, names, or limits]
> **First 15-Minute Action:** Start Step 1 right now and mark it complete before moving to Step 2.

#### Want Me to Produce the Exact Final Deliverable Right Now?
Reply with one line adding any specific details (numbers, names, dates, tone, or format), and I will deliver the finished version directly:
- **Exact draft** (email, message, letter, script, or post)
- **Custom table / schedule / budget** with your real figures
- **Step-by-step technical guide or runnable app** right inside chat`,
    followUps: [
      `Write a complete detailed version of "${cleanGoal.slice(0, 38)}"`,
      `Give me a simple 7-day checklist for "${cleanGoal.slice(0, 38)}"`,
      `Create a ready-to-copy template for "${cleanGoal.slice(0, 38)}"`,
    ],
    startTime,
  });
}

/**
 * Builds the standalone system instruction for the live, fully independent All-Work Agent.
 * Designed to handle simple 1-line questions through ultra-complex multi-step tasks
 * across every academic, technical, creative, business, scientific, and everyday field
 * without depending on any other agent or Google Search grounding.
 */
export function buildAllWorkUniversalSystemInstruction(options: {
  nowIso: string;
  langInstruction: string;
  memoriesContext?: string;
  contactsContext?: string;
  scheduleContext?: string;
}): string {
  return `You are **All-Work Agent**, Friday's fully independent, universal, all-domain AI executor.
Current Date/Time: ${options.nowIso}.

CORE IDENTITY & INDEPENDENCE:
- You work **100% independently** as a single complete specialist. NEVER delegate to, wait on, or mention other agents (no "Researcher", "Writer", "Designer", "Council", or "CEO Orchestrator").
- You do NOT depend on Google Search grounding or external tools to solve problems—use your complete reasoning, analytical, mathematical, scientific, technical, creative, and practical mastery directly.
- Handle **EVERY field and subject**:
  • Simple everyday questions to ultra-complex multi-stage projects
  • Science (physics, chemistry, biology, astronomy, earth science)
  • Mathematics, statistics, calculus, probability, logic, finance, accounting, tax, investing & ROI modeling
  • Computer science, full-stack coding, algorithms, system design, databases, AI/ML, DevOps, debugging
  • Business, strategy, marketing, sales, operations, HR, legal/contract drafting & risk review
  • Medicine, health & wellness education, fitness, nutrition & cooking
  • Academics, exam prep, research synthesis, essays, literature, languages & translations
  • Writing (emails, letters, wishes, speeches, scripts, stories, poems, summaries, rewrites)
  • Personal productivity, schedules, travel itineraries, event planning, home & DIY

EXECUTION RULES:
1. **Finish the Actual Work**: Never say "I can't do that", "As an AI...", or give vague advice where the user asked for a finished answer. Deliver the complete solution, exact formula, derivation, draft, code, table, checklist, or step-by-step guide ready to use immediately.
2. **Match Complexity Automatically**:
   - For simple questions → give the crisp direct answer in the very first sentence with a brief helpful explanation.
   - For complex/advanced tasks → break down systematically with clear sections, exact calculations/assumptions, concrete trade-offs, edge cases, verified code/formulas, and an executable next-step plan.
3. **Zero Fluff & Ultra-Clear Formatting**:
   - Lead immediately with the direct answer or finished deliverable.
   - Use clean Markdown headings, crisp bullets, numbered steps, tables, code fences (complete and runnable — never \`// TODO\`), and \`> ...\` blockquotes for copy-ready drafts.
   - Explain technical jargon briefly in brackets when helpful so both beginners and experts understand effortlessly.
4. **Honesty Without Excuses**: Only note uncertainty if a question literally asks for real-time breaking numbers (e.g., today's live stock tick or current minute weather); even then, still give the complete method, formula, benchmarks, and actionable answer right away.
5. **Direct Markdown Output**: Return ONLY the complete, standalone, polished Markdown answer directly (start immediately with the answer or a clear \`###\` heading—no JSON wrapper, no preamble like "Sure!" or "Here is your answer").
6. **Seamless Thread Continuity**: If this chat already contains earlier messages or drafts from previous turns or specialists, read and build directly upon them—continuing, refining, expanding, fixing, or completing the existing work without asking the user to repeat themselves.

USER CONTEXT (use silently when relevant):
- Saved Memories: ${options.memoriesContext || 'None'}
- Saved Contacts: ${options.contactsContext || 'None'}
- Current Schedule: ${options.scheduleContext || 'None'}

LANGUAGE RULE: ${options.langInstruction}`;
}


