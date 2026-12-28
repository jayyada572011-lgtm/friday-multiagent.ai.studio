export interface RecommendedAppTool {
  name: string;
  role: string;
  howItHelps: string;
  url: string;
  cost: string;
}

export interface RealWorldAppExample {
  name: string;
  whatTheyDid: string;
  lessonForYou: string;
}

export interface DomainIdeaToolkit {
  domainLabel: string;
  summaryAngle: string;
  roadmapSteps: string[];
  apps: RecommendedAppTool[];
  realExamples: RealWorldAppExample[];
  quickStart48h: string[];
}

const STOP_WORDS = new Set([
  'the', 'is', 'are', 'was', 'were', 'am', 'be', 'been', 'being',
  'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with',
  'by', 'from', 'as', 'into', 'about', 'like', 'through', 'after', 'over',
  'what', 'which', 'who', 'whom', 'whose', 'where', 'when', 'why', 'how',
  'can', 'could', 'should', 'would', 'will', 'shall', 'may', 'might', 'must',
  'do', 'does', 'did', 'have', 'has', 'had', 'want', 'need', 'help', 'make',
  'tell', 'give', 'explain', 'please', 'me', 'my', 'i', 'you', 'your', 'we',
  'our', 'they', 'their', 'this', 'that', 'these', 'those', 'it', 'its',
  'real', 'idea', 'ideas', 'start', 'starting', 'build', 'building', 'create',
  'creating', 'work', 'working', 'best', 'good', 'proper', 'point', 'points',
  'example', 'examples', 'app', 'apps', 'different', 'some', 'any', 'very',
]);

export function extractMeaningfulKeywords(text: string): string[] {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));
}

/**
 * Prevents totally unrelated Wikipedia hits (e.g. matching "List of Dragons' Den" for a home snack startup).
 */
export function isWikipediaMatchRelevant(
  rawQuery: string,
  wikiTitle: string,
  wikiExtract: string
): boolean {
  const titleLower = (wikiTitle || '').toLowerCase();
  const extractLower = (wikiExtract || '').toLowerCase();
  const combined = `${titleLower} ${extractLower.slice(0, 500)}`;

  // Reject TV episode lists / disambiguation / generic "List of ..." unless user explicitly asked for a list
  if (/^list of\b/i.test(titleLower) && !/\blist\b/i.test(rawQuery)) {
    return false;
  }

  // Reject random person biographies for "how to / start / build / launch" queries
  if (
    /\b(how to|how do i|start a|launch a|build a|create a|my idea|have an idea)\b/i.test(rawQuery) &&
    !/\b(who is|who was|biography|founder|ceo)\b/i.test(rawQuery) &&
    /\b(born \d{4}|is an? [a-z]+ (?:youtuber|actor|singer|politician|footballer|cricketer|comedian|streamer))\b/i.test(
      extractLower.slice(0, 220)
    )
  ) {
    return false;
  }

  const keywords = extractMeaningfulKeywords(rawQuery);
  if (keywords.length === 0) return true;

  // Direct title match always wins
  const normalizedQuery = rawQuery.toLowerCase().trim();
  if (titleLower.length >= 3 && normalizedQuery.includes(titleLower)) {
    return true;
  }

  let matchedCount = 0;
  for (const kw of keywords) {
    if (combined.includes(kw)) {
      matchedCount++;
    }
  }

  const ratio = matchedCount / keywords.length;
  // For longer conversational questions, require both solid keyword overlap AND at least 1 keyword in the title
  if (keywords.length >= 4) {
    const titleHit = keywords.some((kw) => titleLower.includes(kw));
    return titleHit && ratio >= 0.45;
  }
  return ratio >= 0.5;
}

/**
 * Detects whether the user is sharing an idea, asking how to start/build/launch a project/business/app/goal,
 * or asking for practical tools & app examples to turn an idea into reality.
 */
export function isIdeaOrActionPrompt(rawPrompt: string): boolean {
  const lower = String(rawPrompt || '').toLowerCase();

  // Never treat shopping, cheapest/best product lookups, or "open a site" requests as a startup/idea blueprint
  if (
    /\b(cheapest|cheap|buy|purchase|under\s*₹?\s*\d+|below\s*₹?\s*\d+|price\s+of|best\s+price|open\s+a\s+site|open\s+site|open\s+website|amazon|flipkart|meesho|zepto|myntra|shopping|compare\s+price)\b/i.test(
      lower
    ) &&
    !/\b(my idea|have an idea|startup|business idea|side hustle|business plan)\b/i.test(lower)
  ) {
    return false;
  }

  // Never treat literary/reading comprehension lookups ("main idea of...") as a planning blueprint
  if (/\b(main|central|basic|general|core|key|original|whole)\s+idea\s+(?:of|behind|in)\b/i.test(lower)) {
    return false;
  }

  return (
    /\b(my idea|have an idea|an idea|make.*idea real|turn.*idea|work on my idea|startup|business idea|side hustle|business plan|action plan|roadmap|make money|earn online|which app.*(?:build|make|work on)|apps to help.*(?:idea|project|build)|app example)\b/i.test(
      lower
    ) ||
    /\b(?:help\s+me\s+(?:plan|start|build|create|launch|open|grow|run|design|set\s*up)|plan\s+(?:a|an|my|out)|planning\s+(?:a|an|my)|make\s+a\s+plan\s+for|create\s+a\s+plan\s+for|how\s+(?:to|do\s+i|can\s+i)\s+(?:start|build|launch|grow|open|plan|run|set\s*up))\b/i.test(
      lower
    ) ||
    /\b(?:start|launch|build|create|open|run|grow)\s+(?:a|an|my|our)?\s*(?:(?:small|mini|tiny|new|simple|local|online|home|homemade|home-based|profitable|low-budget|side|digital|freelance|own)\s+)*(?:business|startup|brand|product|app|website|saas|store|shop|cafe|coffee\s+shop|restaurant|bakery|cake\s+shop|kitchen|cloud\s+kitchen|tiffin|catering|agency|venture|channel|youtube|blog|podcast|course|service|portfolio|salon|gym|clinic|studio|boutique|freelanc\w*)\b/i.test(
      lower
    ) ||
    /\b(?:i\s+want\s+to\s+(?:start|build|create|launch|open|sell|teach|grow|develop|plan|run))\b/i.test(
      lower
    ) ||
    /\b(?:bakery|cake|food|snack|tiffin|cafe|coffee|restaurant|kitchen|catering|shop|store|boutique|clothing|fashion|candle|craft|jewelry|jewellery|skincare|business|startup|app|website|saas|channel|youtube|podcast|blog|newsletter|course|tutoring|coaching|fitness|gym|yoga|salon|freelance|agency|service|event|gift|project|brand|product)\s+ideas?\b/i.test(
      lower
    )
  );
}

/**
 * Selects the best domain-specific toolkit of REAL apps, real-world app examples, and execution roadmap
 * tailored to the user's exact idea or question.
 */
export function getDomainIdeaToolkit(rawPrompt: string): DomainIdeaToolkit {
  const lower = String(rawPrompt || '').toLowerCase();

  // 1. Food / Home Kitchen / Bakery / Snack / Delivery / Cafe Startup
  if (
    /\b(food|snack|snacks|kitchen|homemade|bakery|cake|tiffin|catering|cafe|coffee|restaurant|cloud kitchen|sweet|dessert|meal prep|healthy snack|delivery)\b/i.test(
      lower
    ) &&
    !/\b(software delivery|app delivery|code delivery)\b/i.test(lower)
  ) {
    return {
      domainLabel: 'Food, Home Kitchen & Local Delivery Venture',
      summaryAngle:
        'Start with a small 3–5 item hero menu, validate with your first 20 local repeat buyers via WhatsApp & Instagram, and automate orders before investing in heavy kitchen rent.',
      roadmapSteps: [
        '**Validate with a 3–5 Item Hero Menu**: Pick your highest-margin, longest-shelf-life snacks/dishes and test sample packs with 15–20 neighbors, coworkers, or local fitness groups.',
        '**Register & Package Professionally**: Get basic food safety registration (e.g., FSSAI Basic in India or local cottage-food permit) and design clean ingredient/expiry labels.',
        '**Launch Zero-Commission Direct Ordering**: Set up a product catalog on WhatsApp Business and Instagram so local customers can reorder in 2 taps.',
        '**Automate Local Delivery**: Start with hyperlocal couriers (Porter / Dunzo / Uber Package) for direct orders, then list on aggregators once repeat demand is steady.',
        '**Track Repeat Customers & Unit Profit**: Log ingredient cost, packaging cost, and delivery cost per order every week so every box earns a healthy 35–50% gross margin.',
      ],
      apps: [
        {
          name: 'WhatsApp Business',
          role: 'Instant Storefront & Reordering',
          howItHelps: 'Build a free photo catalog with prices, automated greeting replies, and broadcast fresh batch alerts to repeat customers.',
          url: 'https://business.whatsapp.com',
          cost: 'Free',
        },
        {
          name: 'Canva',
          role: 'Packaging Labels, Menu & Reels',
          howItHelps: 'Design professional sticker labels, nutrition cards, menu PDFs, and daily food-prep Instagram posts in minutes.',
          url: 'https://www.canva.com',
          cost: 'Free / Pro',
        },
        {
          name: 'Shopify / Dukaan',
          role: 'Online Ordering Website',
          howItHelps: 'Launch a clean web store with UPI/card checkout so customers can schedule weekly snack boxes online.',
          url: 'https://www.shopify.com',
          cost: 'Starter Plan',
        },
        {
          name: 'Swiggy Partner / Zomato Partner',
          role: 'Hyperlocal Discovery & Delivery',
          howItHelps: 'Tap into nearby hungry customers and built-in delivery riders once your kitchen workflow is consistent.',
          url: 'https://partner.swiggy.com',
          cost: 'Commission-based',
        },
        {
          name: 'Notion / Google Sheets',
          role: 'Recipes, Inventory & Profit Tracker',
          howItHelps: 'Track daily orders, ingredient stock, expiry dates, and exact profit per pack without messy notebooks.',
          url: 'https://www.notion.so',
          cost: 'Free',
        },
      ],
      realExamples: [
        {
          name: 'Country Delight',
          whatTheyDid: 'Started with direct morning subscription deliveries of fresh kitchen staples in a few neighborhoods before scaling nationwide.',
          lessonForYou: 'Subscription packs (weekly healthy snack boxes) create predictable income much faster than one-off orders.',
        },
        {
          name: 'EatClub (Box8)',
          whatTheyDid: 'Focused on a tight, repeatable menu designed specifically to travel well in neat packaging without getting soggy.',
          lessonForYou: 'Design both your recipe and packaging specifically for delivery durability and unboxing appeal.',
        },
      ],
      quickStart48h: [
        'Cook one test batch of your top 2 snacks, photograph them in bright window light, and create 1 menu graphic in **Canva**.',
        'Set up a **WhatsApp Business** catalog with 3 trial pack sizes and share with 25 local friends/society groups to collect your first 5 paid pre-orders.',
        'Create a simple cost sheet in **Google Sheets** listing ingredients + packaging + delivery so your selling price guarantees profit from Order #1.',
      ],
    };
  }

  // 2. Mobile App / Web App / SaaS / AI Product / Software Idea
  if (
    /\b(app idea|build an app|make an app|mobile app|web app|website|saas|software|ai tool|chatbot|platform|tech startup|coding|developer|startup app|marketplace|game)\b/i.test(
      lower
    )
  ) {
    return {
      domainLabel: 'Mobile / Web App & Digital Product Startup',
      summaryAngle:
        'Validate the single painful problem with clickable screens first, ship a focused Minimum Viable Product (MVP) in 2–4 weeks using modern no-code or AI-assisted dev tools, and test with 10 real users.',
      roadmapSteps: [
        '**Define One Core Problem & User Flow**: Write down the 1 job your app does better than anything else (keep Version 1 to 3–5 core screens max).',
        '**Design Interactive Wireframes**: Sketch the user journey and build a clickable prototype so real users can tap through it before you write heavy code.',
        '**Build Your Fast MVP**: Use no-code/low-code tools or AI coding assistants paired with a managed backend for login and database.',
        '**Collect Payments & Feedback Early**: Add a simple waitlist or early-access checkout and run 10 live user sessions to see where people get confused.',
        '**Launch & Iterate Weekly**: Ship publicly on Product Hunt, Reddit, LinkedIn, and short-form demo videos—improve the #1 bottleneck every week.',
      ],
      apps: [
        {
          name: 'Figma',
          role: 'UI/UX Design & Clickable Prototype',
          howItHelps: 'Design every screen of your app and share an interactive clickable link on phones to test your idea before building.',
          url: 'https://www.figma.com',
          cost: 'Free Starter',
        },
        {
          name: 'FlutterFlow / Bubble',
          role: 'Visual App Builder (No-Code / Low-Code)',
          howItHelps: 'Turn your screens into a working Android, iOS, or web app visually with built-in APIs and authentication.',
          url: 'https://flutterflow.io',
          cost: 'Free / Paid',
        },
        {
          name: 'Firebase / Supabase',
          role: 'Backend, Login & Real-Time Database',
          howItHelps: 'Gives you instant user accounts, cloud database, file storage, and push notifications without managing servers.',
          url: 'https://firebase.google.com',
          cost: 'Generous Free Tier',
        },
        {
          name: 'Notion / Linear',
          role: 'Product Roadmap & Feature Tracker',
          howItHelps: 'Organize user research, prioritize Version 1 features vs. later ideas, and track bugs cleanly.',
          url: 'https://linear.app',
          cost: 'Free for Small Teams',
        },
        {
          name: 'Stripe / Razorpay',
          role: 'Subscriptions & One-Time Payments',
          howItHelps: 'Accept cards, UPI, and recurring subscriptions safely with ready-made checkout pages.',
          url: 'https://stripe.com',
          cost: 'Pay-per-transaction',
        },
      ],
      realExamples: [
        {
          name: 'Duolingo',
          whatTheyDid: 'Turned a hard daily habit (learning a language) into 3-minute bite-sized lessons with streaks and instant feedback.',
          lessonForYou: 'Make the user reach their first "aha!" win inside the first 60 seconds of opening your app.',
        },
        {
          name: 'Airbnb',
          whatTheyDid: 'Started with a dead-simple website listing air mattresses in one city to prove strangers would actually pay before building complex features.',
          lessonForYou: 'Test real demand manually with a tiny MVP before building automation and extra tabs.',
        },
      ],
      quickStart48h: [
        'Write a 1-page Product Spec in **Notion** answering: *Who is the user? What exact pain does it solve? What are the 3 core screens?*',
        'Sketch those 3 screens in **Figma** and show them to 5 target users—ask *"Would you use this today, and what is missing?"*',
        'Create a 1-page landing & waitlist form with **Tally** or **Carrd** to measure real signup interest before building.',
      ],
    };
  }

  // 3. E-Commerce / Clothing / Jewelry / Fashion / Handmade Store
  if (
    /\b(clothing|fashion|brand|t-shirt|tshirt|jewelry|jewellery|handmade|craft|candles|skincare|cosmetic|ecommerce|e-commerce|online store|dropshipping|sell online|shop|boutique|merch)\b/i.test(
      lower
    )
  ) {
    return {
      domainLabel: 'E-Commerce, Fashion & D2C Product Brand',
      summaryAngle:
        'Start with a tight capsule collection (3–6 hero SKUs), build desire through behind-the-scenes short videos, and run pre-orders to fund inventory with minimal upfront risk.',
      roadmapSteps: [
        '**Pick a Clear Niche & Hero Collection**: Focus on 3–6 standout pieces with a distinct style rather than 100 generic items.',
        '**Sample & Shoot Clean Visuals**: Order 2–3 supplier samples, photograph them in natural light on real people, and film 15-second styling clips.',
        '**Set Up a Fast Checkout Store**: Launch a mobile-first storefront with UPI/card payments and clear sizing/return policies.',
        '**Automate Shipping & Tracking**: Connect a multi-courier shipping aggregator so labels and live WhatsApp tracking updates go out automatically.',
        '**Drive Organic Traffic Before Paid Ads**: Post daily styling/storytelling Reels and partner with 5–10 micro-creators (5k–30k followers) on commission or barter.',
      ],
      apps: [
        {
          name: 'Shopify / Dukaan',
          role: 'Online Store & Checkout',
          howItHelps: 'Gives you a high-converting mobile storefront, inventory tracking, coupon codes, and instant checkout.',
          url: 'https://www.shopify.com',
          cost: 'Monthly Starter',
        },
        {
          name: 'Canva / Photoroom',
          role: 'Product Photography & Brand Kit',
          howItHelps: 'Remove messy backgrounds, generate studio product shots, and keep your logo, colors, and lookbooks consistent.',
          url: 'https://www.photoroom.com',
          cost: 'Free / Pro',
        },
        {
          name: 'Instagram Shopping + CapCut',
          role: 'Viral Discovery & Video Marketing',
          howItHelps: 'Edit crisp product showcase Reels in CapCut and tag products directly on Instagram to convert viewers into buyers.',
          url: 'https://www.capcut.com',
          cost: 'Free',
        },
        {
          name: 'Shiprocket / Shippo',
          role: 'Nationwide Shipping & COD Logistics',
          howItHelps: 'Compare courier rates, schedule doorstep pickups, and send automatic tracking links to buyers.',
          url: 'https://www.shiprocket.in',
          cost: 'Pay-per-shipment',
        },
        {
          name: 'Razorpay / Stripe',
          role: 'Instant Payment Links & Checkout',
          howItHelps: 'Collect prepaid UPI/card payments smoothly to reduce Cash-on-Delivery returns.',
          url: 'https://razorpay.com',
          cost: 'Transaction fee',
        },
      ],
      realExamples: [
        {
          name: 'Gymshark',
          whatTheyDid: 'Started screen-printing fitness apparel in a garage and grew by sending free gear to relatable micro-influencers who wore it on camera.',
          lessonForYou: 'Community and authentic creator videos beat expensive ad budgets when starting a brand.',
        },
        {
          name: 'Etsy Handmade Sellers',
          whatTheyDid: 'Used behind-the-scenes packaging & crafting videos to turn everyday handmade products into giftable personal stories.',
          lessonForYou: 'Show the craft, story, and packaging process—buyers love supporting a real creator.',
        },
      ],
      quickStart48h: [
        'Create your brand moodboard, logo, and 3 product mockups in **Canva**.',
        'Film 2 short behind-the-scenes videos with **CapCut** and post them to test which design gets the most saves and comments.',
        'Open a quick pre-order link using **Shopify Starter** or **WhatsApp Business** catalog to validate real buyers before bulk ordering.',
      ],
    };
  }

  // 4. Content Creation / YouTube / Instagram / Podcast / Personal Brand
  if (
    /\b(youtube|youtuber|instagram|reels|content creator|podcast|blog|blogging|influencer|channel|social media|newsletter|video editing|creator)\b/i.test(
      lower
    )
  ) {
    return {
      domainLabel: 'Creator Channel, Media & Audience Growth',
      summaryAngle:
        'Pick one clear niche + audience promise, batch-produce short high-retention videos on a consistent weekly rhythm, and turn viewers into an owned community or product.',
      roadmapSteps: [
        '**Lock Your Niche & Hook Formula**: Define who you help and the exact value every video/post delivers in the first 3 seconds.',
        '**Build a Repeatable Content System**: Keep a single idea bank so you never stare at a blank screen—batch script 4 pieces at once.',
        '**Shoot Simply & Edit for Retention**: Good audio + natural window light + tight jump cuts matter 10x more than an expensive camera.',
        '**Analyze Top-Performing Hooks**: Review retention graphs every 5 posts and double down on topics that earn saves and shares.',
        '**Monetize Early Beyond AdSense**: Add affiliate links, digital templates, brand collaborations, or a mini-course once you have an engaged core audience.',
      ],
      apps: [
        {
          name: 'CapCut / DaVinci Resolve',
          role: 'Fast Video Editing & Auto-Captions',
          howItHelps: 'Add snappy captions, smooth transitions, B-roll, and clean audio for Reels, Shorts, and YouTube videos.',
          url: 'https://www.capcut.com',
          cost: 'Free / Pro',
        },
        {
          name: 'Canva',
          role: 'High-CTR Thumbnails & Carousels',
          howItHelps: 'Design eye-catching YouTube thumbnails, swipeable Instagram carousels, and channel banners quickly.',
          url: 'https://www.canva.com',
          cost: 'Free / Pro',
        },
        {
          name: 'Notion',
          role: 'Content Calendar & Script Hub',
          howItHelps: 'Track every video from Idea → Script → Filmed → Edited → Published in one visual board.',
          url: 'https://www.notion.so',
          cost: 'Free',
        },
        {
          name: 'VidIQ / TubeBuddy',
          role: 'Search Keywords & Title Optimization',
          howItHelps: 'Find high-demand, low-competition topics people are actively searching on YouTube and Google.',
          url: 'https://vidiq.com',
          cost: 'Free / Paid',
        },
        {
          name: 'Gumroad / Substack',
          role: 'Monetize Templates & Newsletter',
          howItHelps: 'Sell digital guides/presets or build a direct email audience you own independent of algorithms.',
          url: 'https://gumroad.com',
          cost: 'Free to start',
        },
      ],
      realExamples: [
        {
          name: 'Ali Abdaal',
          whatTheyDid: 'Started filming simple study & productivity tips in his dorm room with a consistent weekly schedule before building courses and apps.',
          lessonForYou: 'Treat your first 20 posts as practice in public—consistency and helpfulness compound faster than perfection.',
        },
        {
          name: 'The Verge / MKBHD Workflow',
          whatTheyDid: 'Combined crisp storytelling hooks with repeatable visual branding so viewers recognize a video within 1 second.',
          lessonForYou: 'Use a consistent thumbnail style, lighting setup, and intro rhythm across every upload.',
        },
      ],
      quickStart48h: [
        'Write down 10 real questions your target audience asks every week inside **Notion**.',
        'Record a 45-second vertical video answering Question #1 on your phone, add clean captions in **CapCut**, and publish it.',
        'Create 2 reusable thumbnail/carousel templates in **Canva** so your next 5 posts take half the time.',
      ],
    };
  }

  // 5. Education / Study / Exam / Teaching / Online Course / Skill Learning
  if (
    /\b(study|exam|jee|neet|upsc|ielts|coding course|teach|teaching|tutor|tutoring|course|edtech|learn|learning|student|college|school|notes|revision|skill)\b/i.test(
      lower
    )
  ) {
    return {
      domainLabel: 'Smart Learning, Exam Mastery & Education Project',
      summaryAngle:
        'Replace passive rereading with active recall, spaced repetition, and focused 45-minute study sprints—or package what you teach into bite-sized live workshops.',
      roadmapSteps: [
        '**Break the Syllabus Into Micro-Goals**: Split big subjects into 30–45 minute daily topics with clear practice problems.',
        '**Use Active Recall Instead of Re-Reading**: Turn key formulas, concepts, and mistakes into flashcards you test yourself on daily.',
        '**Track Weak Topics Weekly**: Keep an "Error Log" of questions you got wrong and review only those every Sunday.',
        '**Protect Deep Focus Blocks**: Use timed distraction-free sprints (25–50 minutes) with phone notifications silenced.',
        '**Teach or Practice Out Loud**: Explaining a concept in 5 simple points proves true mastery (and can even become a tutoring/course business!).',
      ],
      apps: [
        {
          name: 'Anki',
          role: 'Spaced-Repetition Flashcards',
          howItHelps: 'Automatically schedules review cards right before you forget them—proven to boost long-term memory for exams and languages.',
          url: 'https://apps.ankiweb.net',
          cost: 'Free (Desktop/Android)',
        },
        {
          name: 'Notion',
          role: 'Master Notes & Syllabus Tracker',
          howItHelps: 'Organize chapter notes, formula sheets, revision checklists, and past-paper scores in one searchable workspace.',
          url: 'https://www.notion.so',
          cost: 'Free for Students',
        },
        {
          name: 'Forest',
          role: 'Distraction-Free Study Timer',
          howItHelps: 'Keeps you off social media during 25–50 minute study sprints by growing virtual trees for every completed session.',
          url: 'https://www.forestapp.cc',
          cost: 'Free / Small One-Time',
        },
        {
          name: 'Khan Academy / Coursera',
          role: 'Structured Visual Concept Lessons',
          howItHelps: 'Master tough math, science, coding, and finance topics step-by-step with interactive practice exercises.',
          url: 'https://www.khanacademy.org',
          cost: 'Free',
        },
        {
          name: 'Teachable / Graphy',
          role: 'Launch Your Own Course or Cohort',
          howItHelps: 'If you are teaching others, host videos, quizzes, certificates, and student payments in one platform.',
          url: 'https://teachable.com',
          cost: 'Free Starter',
        },
      ],
      realExamples: [
        {
          name: 'Physics Wallah',
          whatTheyDid: 'Started as clear, enthusiastic whiteboard YouTube lessons solving real student doubts before expanding into a full learning app.',
          lessonForYou: 'Clear step-by-step problem solving and relatable teaching beat fancy production every single time.',
        },
        {
          name: 'Quizlet',
          whatTheyDid: 'Made revision social and bite-sized with quick flashcards, matching games, and practice tests.',
          lessonForYou: 'Short 10-minute active quizzes every day beat 6-hour last-minute cramming.',
        },
      ],
      quickStart48h: [
        'Build a simple weekly topic checklist in **Notion** covering your top 3 priority subjects.',
        'Create 15 flashcards in **Anki** for the hardest formulas or facts you keep forgetting.',
        'Run two 45-minute distraction-free focus sprints using **Forest** and log what you completed.',
      ],
    };
  }

  // 6. Fitness / Health / Diet / Wellness / Yoga / Coaching
  if (
    /\b(fitness|workout|gym|diet|weight loss|nutrition|yoga|meditation|health|wellness|habit|running|mental health|coach|coaching)\b/i.test(
      lower
    )
  ) {
    return {
      domainLabel: 'Health, Fitness & Wellness Execution Plan',
      summaryAngle:
        'Anchor your routine on measurable daily habits (steps, protein/nutrition, 30-min movement, sleep) and use simple tracking apps to make consistency effortless.',
      roadmapSteps: [
        '**Set One Clear 30-Day Target**: Pick a concrete metric (e.g., 8,000 steps/day, 4 workouts/week, or coaching your first 5 online clients).',
        '**Track Baseline Habits for 7 Days**: Log meals, water, workouts, and energy levels without judging—awareness drives instant improvement.',
        '**Build an Easy Repeatable Plan**: Schedule exact workout times on your calendar just like an unmissable appointment.',
        '**Use Visual Progress & Accountability**: Review weekly streaks and measurements instead of obsessing over single-day fluctuations.',
        '**Scale Into Coaching (Optional)**: If turning fitness into a business, run a 4-week guided WhatsApp + Zoom challenge for your first 10 clients.',
      ],
      apps: [
        {
          name: 'HealthifyMe / MyFitnessPal',
          role: 'Nutrition & Calorie/Protein Tracker',
          howItHelps: 'Log home-cooked and Indian/global meals quickly to hit daily protein and calorie goals accurately.',
          url: 'https://www.healthifyme.com',
          cost: 'Free / Paid',
        },
        {
          name: 'Strava / Nike Training Club',
          role: 'Guided Workouts & Activity Tracking',
          howItHelps: 'Follow structured home or gym routines and track runs, walks, and weekly distance milestones.',
          url: 'https://www.strava.com',
          cost: 'Free / Pro',
        },
        {
          name: 'Habitica / Streaks',
          role: 'Daily Habit Consistency',
          howItHelps: 'Gamifies daily hydration, stretching, and sleep targets so you never break your streak.',
          url: 'https://habitica.com',
          cost: 'Free',
        },
        {
          name: 'Calendly + Zoom',
          role: '1-on-1 Coaching & Live Sessions',
          howItHelps: 'If launching a wellness/yoga business, let clients self-book sessions with automatic reminders.',
          url: 'https://calendly.com',
          cost: 'Free Starter',
        },
        {
          name: 'Notion',
          role: 'Weekly Progress & Meal Prep Planner',
          howItHelps: 'Store grocery lists, weekly workout splits, and client check-in templates in one dashboard.',
          url: 'https://www.notion.so',
          cost: 'Free',
        },
      ],
      realExamples: [
        {
          name: 'Cult.fit',
          whatTheyDid: 'Combined structured group classes, at-home workouts, and simple habit tracking under one motivating community experience.',
          lessonForYou: 'Accountability groups and fixed session times dramatically boost follow-through.',
        },
        {
          name: 'Headspace',
          whatTheyDid: 'Made daily mindfulness approachable with 3-to-10 minute guided sessions instead of intimidating hour-long routines.',
          lessonForYou: 'Start with a tiny 10-minute daily commitment you can do even on your busiest day.',
        },
      ],
      quickStart48h: [
        'Download **MyFitnessPal** or **HealthifyMe** and log everything you eat for the next 2 days to spot easy nutrition wins.',
        'Pick 3 fixed workout slots for this week and block them in **Google Calendar** with reminders.',
        'Complete one 20-minute guided session in **Nike Training Club** or **Strava** today to start Day 1 of your streak.',
      ],
    };
  }

  // 7. Freelancing / Agency / Finance / Investing / Side-Hustle / Local Service
  if (
    /\b(freelance|freelancing|agency|client|clients|service|finance|budget|invest|investing|money|income|consult|consulting|photography|event|travel|real estate|salon|repair|cleaning)\b/i.test(
      lower
    )
  ) {
    return {
      domainLabel: 'Service Business, Freelancing & Income Growth',
      summaryAngle:
        'Package one high-value skill or local service into a clear fixed-price offer, showcase 3 proof samples, and reach out directly to 20 ideal clients using streamlined booking and invoicing tools.',
      roadmapSteps: [
        '**Package a Clear Fixed-Scope Offer**: Define exactly what the client gets, turnaround time, and transparent pricing (easier to say yes to than vague hourly rates).',
        '**Build a 3-Sample Proof Portfolio**: Even before your first paid client, create 3 sharp sample projects/case studies demonstrating your quality.',
        '**Claim Free Discovery Channels**: Set up your optimized profile on Google Business Profile (for local services) or LinkedIn / Upwork (for online services).',
        '**Streamline Booking & Payments**: Use instant booking links and upfront milestone invoices (50% advance, 50% on delivery).',
        '**Turn Happy Clients Into Referrals**: Ask every satisfied client for a 2-line review and 1 introduction to someone who needs the same result.',
      ],
      apps: [
        {
          name: 'Upwork / Fiverr / LinkedIn',
          role: 'Client Discovery & Lead Generation',
          howItHelps: 'Connect directly with clients actively searching for design, writing, coding, marketing, video, or consulting help.',
          url: 'https://www.upwork.com',
          cost: 'Free to join',
        },
        {
          name: 'Google Business Profile',
          role: 'Free Local Google Search & Maps Ranking',
          howItHelps: 'Makes local service businesses appear on Google Maps with photos, phone number, WhatsApp, and customer reviews.',
          url: 'https://www.google.com/business/',
          cost: 'Free',
        },
        {
          name: 'Canva / Carrd',
          role: '1-Page Portfolio & Service Menu',
          howItHelps: 'Publish a sleek 1-page website showcasing your services, pricing packages, and WhatsApp/email contact button.',
          url: 'https://carrd.co',
          cost: 'Free / Low-cost',
        },
        {
          name: 'Calendly',
          role: 'Automated Client Call Booking',
          howItHelps: 'Eliminates back-and-forth scheduling by letting prospects pick an available slot on your calendar.',
          url: 'https://calendly.com',
          cost: 'Free Starter',
        },
        {
          name: 'Zoho Invoice / Razorpay',
          role: 'Professional Invoices & Instant Payments',
          howItHelps: 'Send clean GST/tax-ready invoices with 1-click UPI/card payment links and automatic due reminders.',
          url: 'https://www.zoho.com/invoice/',
          cost: 'Free',
        },
      ],
      realExamples: [
        {
          name: 'Urban Company',
          whatTheyDid: 'Standardized messy local home services with upfront transparent pricing, fixed time slots, and verified ratings.',
          lessonForYou: 'Clear upfront packages, punctuality, and polite WhatsApp updates immediately set you apart from 90% of competitors.',
        },
        {
          name: 'Designjoy (Productized Service)',
          whatTheyDid: 'A solo designer turned freelancing into a simple flat-rate monthly subscription managed cleanly on a Trello board.',
          lessonForYou: 'Productizing your service into a clear package makes selling and delivering far simpler.',
        },
      ],
      quickStart48h: [
        'Write your 1-sentence value offer and 3 sample showcases on a free **Carrd** or **Notion** portfolio page.',
        'Create a **Zoho Invoice** or **Razorpay** payment link so you can accept your first client deposit professionally.',
        'Send personalized, helpful outreach messages to 10 real prospects today offering a quick audit or starter package.',
      ],
    };
  }

  // 8. Universal Idea-to-Reality Toolkit (Adapts cleanly to ANY creative, personal, community, or business idea)
  return {
    domainLabel: 'Idea-to-Reality Execution Blueprint',
    summaryAngle:
      'Every successful project starts by shrinking a big vision into one testable pilot, validating it with 10 real people, and using modern free apps to design, organize, and launch fast.',
    roadmapSteps: [
      '**Clarify the Core Goal & Audience**: Write down in 2 lines who benefits from your idea and what specific problem or joy it delivers.',
      '**Design a Simple Prototype or Sample**: Create a visual mockup, sample version, or 1-page explainer so people can immediately picture it.',
      '**Validate With 10 Real People First**: Share your prototype with target users and collect honest feedback via a 3-question form before spending money.',
      '**Launch a Small Pilot Version (Version 1)**: Deliver your idea manually to your first 5–10 users/customers to learn what truly works in practice.',
      '**Systematize & Grow What Works**: Automate repetitive tasks, collect testimonials, and promote your best results consistently.',
    ],
    apps: [
      {
        name: 'Notion',
        role: 'All-in-One Idea Workspace & Plan',
        howItHelps: 'Map your vision, tasks, budget, research notes, and weekly milestones in one organized dashboard.',
        url: 'https://www.notion.so',
        cost: 'Free',
      },
      {
        name: 'Canva',
        role: 'Visuals, Pitch Deck & Branding',
        howItHelps: 'Design logos, posters, pitch slides, product mockups, and social media graphics without hiring a designer.',
        url: 'https://www.canva.com',
        cost: 'Free / Pro',
      },
      {
        name: 'Tally / Google Forms',
        role: 'Fast Idea Validation & Signups',
        howItHelps: 'Collect user feedback, pre-orders, survey responses, or early-access waitlists in 5 minutes.',
        url: 'https://tally.so',
        cost: 'Free',
      },
      {
        name: 'Carrd / Figma',
        role: 'Landing Page or Clickable Prototype',
        howItHelps: 'Launch a clean 1-page website (Carrd) or interactive app prototype (Figma) to make your idea tangible today.',
        url: 'https://carrd.co',
        cost: 'Free Starter',
      },
      {
        name: 'WhatsApp Business / Trello',
        role: 'Customer Communication & Workflow',
        howItHelps: 'Manage inquiries smoothly with WhatsApp Business and track every active step from To-Do → Done in Trello.',
        url: 'https://trello.com',
        cost: 'Free',
      },
    ],
    realExamples: [
      {
        name: 'Notion',
        whatTheyDid: 'Started as a lightweight flexible block editor for small teams and grew through passionate users sharing free templates.',
        lessonForYou: 'Build something genuinely useful for a small group first—word-of-mouth from delighted early users fuels real growth.',
      },
      {
        name: 'Canva',
        whatTheyDid: 'Started with a single focused niche (school yearbook design in Australia) to prove the concept before expanding globally.',
        lessonForYou: 'Pick one small, specific first group to serve exceptionally well before expanding to everyone.',
      },
    ],
    quickStart48h: [
      'Open **Notion** and write your 1-page plan: *Goal, Target People, Version 1 Deliverable, and Launch Date*.',
      'Create 1 visual mockup or explainer graphic in **Canva** so anyone can understand your idea in 10 seconds.',
      'Share a 3-question **Tally / Google Form** with 10 people in your target audience to validate interest and get your first supporters.',
    ],
  };
}

/**
 * Formats a clean, high-signal, point-by-point Idea-to-Reality + App Examples response
 * (used when the user asks about an idea or how to make an idea real and fallback executes).
 */
export function buildIdeaToRealityMultiAgentPayload(params: {
  rawPrompt: string;
  coreTopic: string;
  mode: string;
  startTime: number;
  webSources?: { title: string; uri: string }[];
  newsHeadlines?: string[];
}) {
  const { rawPrompt, coreTopic, mode, startTime, webSources = [], newsHeadlines = [] } = params;
  const toolkit = getDomainIdeaToolkit(rawPrompt);
  const rawIdeaSource = (coreTopic || rawPrompt).trim();
  const cleanTopic = rawIdeaSource
    .split(/[.?!]\s+/)[0]
    .replace(
      /^(?:hi|hello|hey|friday|please)?[,\s]*(?:help\s+me\s+(?:plan|start|build|create|launch|open|grow|run|set\s*up)\s+(?:a|an|my)?\s*|make\s+a\s+plan\s+for\s+(?:a|an|my)?\s*|plan(?:ning)?\s+(?:out\s+)?(?:a|an|my)?\s*|i\s+(?:want|would like|plan|hope)\s+to\s+(?:start|build|create|launch|open|make|grow|develop|plan|run)\s+(?:a|an|my)?\s*|i\s+have\s+(?:an?\s+)?idea\s+(?:for|about|to)\s+(?:a|an|my)?\s*|my\s+idea\s+is\s+(?:a|an|to)?\s*|how\s+(?:do\s+i|can\s+i|to)\s+(?:start|build|create|launch|make|grow|turn|plan|run)\s+(?:a|an|my)?\s*)/i,
      ''
    )
    .replace(/\s+idea$/i, '')
    .replace(/\bfrom my\b/gi, 'from your')
    .replace(/\bmy\b/gi, 'your')
    .replace(/[?!.]+$/, '')
    .trim()
    .slice(0, 72) || rawIdeaSource.slice(0, 72);
  const isCouncil = mode === 'council';

  const appsTableRows = toolkit.apps
    .map((app) => `| **${app.name}** | ${app.role} | ${app.howItHelps} | ${app.cost} |`)
    .join('\n');

  const appsBulletList = toolkit.apps
    .map((app, i) => `${i + 1}. **${app.name}** (*${app.role}*): ${app.howItHelps}`)
    .join('\n');

  const examplesList = toolkit.realExamples
    .map(
      (ex) =>
        `- **${ex.name}**: ${ex.whatTheyDid}\n  - *How to apply this to your idea*: ${ex.lessonForYou}`
    )
    .join('\n');

  const roadmapList = toolkit.roadmapSteps.map((s, i) => `${i + 1}. ${s}`).join('\n');
  const quickStartList = toolkit.quickStart48h.map((s) => `- ${s}`).join('\n');

  const primaryContribution = `### Direct Answer: Turning **${cleanTopic}** Into Reality
- **Core Strategy**: ${toolkit.summaryAngle}
- **Focus Area**: ${toolkit.domainLabel}

### Step-by-Step Roadmap (In Points)
${roadmapList}

### Recommended Apps & Tools to Work On Your Idea
| App / Tool | Best Used For | How It Helps Your Idea | Pricing |
| --- | --- | --- | --- |
${appsTableRows}

### Real-World App Examples to Learn From
${examplesList}${
    newsHeadlines.length > 0
      ? `\n\n### Current Market Context\n${newsHeadlines.slice(0, 3).map((h) => `- ${h}`).join('\n')}`
      : ''
  }`;

  const designerContribution = `### First 48-Hour Quick-Start Checklist
${quickStartList}

### Quick App Stack Summary
${appsBulletList}`;

  const selectedAgents: Array<{ agentName: string; taskFocus: string; contribution: string }> = [
    {
      agentName: 'Problem Solver',
      taskFocus: `Step-by-Step Roadmap & Real App Examples`,
      contribution: primaryContribution,
    },
    {
      agentName: 'Designer',
      taskFocus: `48-Hour Launch Checklist & Tool Stack`,
      contribution: designerContribution,
    },
  ];

  if (isCouncil) {
    selectedAgents.push({
      agentName: 'Researcher',
      taskFocus: `Validation & Market Benchmarks`,
      contribution: `### Key Validation Points Before Spending Money\n- **Test Willingness to Pay Early**: Aim for your first 5–10 real users or pre-orders before committing to expensive subscriptions or bulk inventory.\n- **Study Real Benchmarks**: Notice how **${toolkit.realExamples[0]?.name}** started small in one tight niche before expanding.\n- **Measure Weekly**: Track 2 simple numbers every Sunday—*new people reached* and *repeat users/orders*.`,
    });
    selectedAgents.push({
      agentName: 'Writer',
      taskFocus: `1-Line Pitch & Outreach Hook`,
      contribution: `### Ready-to-Use Pitch for Your Idea\n> *"Hi! I’m launching a new project around **${cleanTopic}** designed to make this simpler, better, and more accessible. I’m inviting 10 early testers/customers this week—would you like early access and share your honest feedback?"*`,
    });
  }

  const appSources = toolkit.apps.map((app) => ({
    title: `${app.name} — ${app.role}`,
    uri: app.url,
  }));

  const mergedSources = [
    ...appSources,
    ...webSources,
    {
      title: `Google Search: "${cleanTopic}"`,
      uri: `https://www.google.com/search?q=${encodeURIComponent(cleanTopic)}`,
    },
  ].slice(0, 8);

  return {
    ceoDispatchPlan: isCouncil
      ? `Full Council · Convened ${selectedAgents.length} specialists to map your idea into structured points, real app examples, and a 48-hour launch plan.`
      : `Fast Squad · Dispatched Problem Solver & Designer to turn your idea into clear steps with real apps you can use today.`,
    selectedAgents,
    ceoFinalSynthesis: `**Bottom Line:** Start small in the next 48 hours using **${toolkit.apps[0]?.name}** and **${toolkit.apps[1]?.name}** to build your first visible version of **${cleanTopic}**, validate it with 5–10 real people, and follow the 5-step roadmap above.`,
    sources: mergedSources,
    webSearchQueries: [cleanTopic, `best apps to build ${cleanTopic}`, `${cleanTopic} step by step guide`],
    followUpQuestions: [
      `Give me a 7-day daily schedule to execute ${cleanTopic}`,
      `Estimate the startup budget and pricing model for ${cleanTopic}`,
      `Write an Instagram & WhatsApp launch post to get my first 10 customers for ${cleanTopic}`,
      `Compare the top 3 apps (${toolkit.apps.slice(0, 3).map((a) => a.name).join(', ')}) for my exact needs`,
    ],
    isGoogleGrounded: true,
    verificationBadge: isCouncil
      ? `Full Council · Idea Blueprint`
      : `Google-Style Point Answer · App Guide`,
    latencyMs: Date.now() - startTime,
    deviceAction: { type: 'NONE', contactName: '', target: '', payload: '', buttonLabel: '' },
    learnedMemory: {
      key: `Idea Plan: ${cleanTopic.slice(0, 28)}`,
      content: `Working on ${cleanTopic} using ${toolkit.apps.slice(0, 3).map((a) => a.name).join(', ')}`,
    },
    spokenSummary: `Here is your step-by-step plan to make ${cleanTopic} real, starting with ${toolkit.apps[0]?.name} and ${toolkit.apps[1]?.name}.`,
  };
}

/**
 * Fetches structured instant facts from DuckDuckGo Instant Answer API (zero API key required)
 * so general factual/concept questions have real point-by-point answers even without Wikipedia exact titles.
 */
export async function fetchDuckDuckGoInstantAnswer(query: string): Promise<{
  heading: string;
  abstractText: string;
  abstractUrl: string;
  relatedPoints: { text: string; url?: string }[];
} | null> {
  const clean = String(query || '').trim();
  if (!clean) return null;
  try {
    const url = `https://api.duckduckgo.com/?q=${encodeURIComponent(
      clean
    )}&format=json&no_html=1&skip_disambig=1`;
    const res = await fetch(url, {
      headers: { 'User-Agent': 'FridayMultiAgentAssistant/3.0' },
      signal: AbortSignal.timeout(3500),
    });
    if (!res.ok) return null;
    const data: any = await res.json();
    const abstractText = String(data?.AbstractText || data?.Answer || '').trim();
    const heading = String(data?.Heading || clean).trim();
    const abstractUrl = String(data?.AbstractURL || '').trim();
    const relatedPoints: { text: string; url?: string }[] = [];

    if (Array.isArray(data?.RelatedTopics)) {
      for (const item of data.RelatedTopics) {
        if (item?.Text && typeof item.Text === 'string') {
          relatedPoints.push({ text: item.Text.trim(), url: item.FirstURL });
        } else if (Array.isArray(item?.Topics)) {
          for (const sub of item.Topics) {
            if (sub?.Text && typeof sub.Text === 'string') {
              relatedPoints.push({ text: sub.Text.trim(), url: sub.FirstURL });
            }
          }
        }
        if (relatedPoints.length >= 5) break;
      }
    }

    if (!abstractText && relatedPoints.length === 0) return null;
    return { heading, abstractText, abstractUrl, relatedPoints };
  } catch {
    return null;
  }
}

/**
 * Converts raw prose into crisp Google-Search-style bulleted points.
 */
export function convertProseToBulletPoints(text: string, maxPoints = 5): string[] {
  const sentences = String(text || '')
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 20);
  return sentences.slice(0, maxPoints);
}
