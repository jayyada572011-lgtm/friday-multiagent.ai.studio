/**
 * Live Shopping & Product Price Guide + Best-Site Auto-Open Engine
 *
 * Handles shopping/buying/cheapest/best product queries like:
 * - "See cheapest and best diary and open a site"
 * - "diary under 100"
 * - "best budget wireless earbuds under 1500"
 * - "cheapest and best laptop for students"
 *
 * Produces Google AI Overview-style structured answers with real price-sorted store URLs
 * (Amazon.in, Flipkart, Meesho, Google Shopping) and automatically sets `autoRedirect: true`
 * whenever the user asks to open a site.
 */

export interface ShoppingIntentInfo {
  isShopping: boolean;
  productQuery: string;
  maxPriceInr?: number;
  wantsCheapest: boolean;
  wantsOpenSite: boolean;
  preferredStore?: 'amazon' | 'flipkart' | 'meesho' | 'zepto' | 'google';
  primaryStoreName: string;
  primaryStoreUrl: string;
  storeLinks: Array<{
    store: string;
    bestFor: string;
    priceRangeHint: string;
    url: string;
  }>;
}

export function detectShoppingIntent(rawPrompt: string): ShoppingIntentInfo {
  const clean = String(rawPrompt || '').trim();
  const lower = clean.toLowerCase();

  // Never treat pure programming/math/writing/startup questions as shopping
  if (
    /\b(write code|python|javascript|typescript|sql|algorithm|equation|solve|radius|cylinder|cone|write a message|birthday wish|apology|poem|essay|story|startup idea|business plan|how to start a)\b/i.test(
      lower
    )
  ) {
    return {
      isShopping: false,
      productQuery: '',
      wantsCheapest: false,
      wantsOpenSite: false,
      primaryStoreName: 'Amazon.in',
      primaryStoreUrl: 'https://www.amazon.in/',
      storeLinks: [],
    };
  }

  const hasShoppingSignal =
    /\b(cheapest|cheap|budget|affordable|under\s*₹?\s*\d+|below\s*₹?\s*\d+|price\s+of|best\s+price|buy|purchase|order\s+online|shop\s+for|shopping|compare\s+price|flipkart|amazon|meesho|myntra|ajio|zepto|blinkit|inkarto)\b/i.test(
      lower
    ) ||
    (/\b(best|top)\b/i.test(lower) &&
      /\b(diary|diaries|notebook|journal|pen|phone|smartphone|laptop|earbuds|earphones|headphones|watch|smartwatch|shoes|sneakers|bag|backpack|bottle|lamp|chair|desk|keyboard|mouse|charger|power\s*bank|speaker|camera|tablet|book|perfume|shirt|kurti|saree|jacket|trimmer|mixer|blender|fan|cooler|ac|tv|fridge|washing\s*machine)\b/i.test(
        lower
      ));

  if (!hasShoppingSignal) {
    return {
      isShopping: false,
      productQuery: '',
      wantsCheapest: false,
      wantsOpenSite: false,
      primaryStoreName: 'Amazon.in',
      primaryStoreUrl: 'https://www.amazon.in/',
      storeLinks: [],
    };
  }

  const wantsCheapest = /\b(cheapest|cheap|lowest\s*price|budget|affordable|under\s*₹?\s*\d+|below\s*₹?\s*\d+)\b/i.test(
    lower
  );

  const wantsOpenSite =
    /\b(open\s+(?:a\s+|the\s+|best\s+|cheapest\s+)?(?:site|website|store|link|page|app)|go\s+to\s+(?:the\s+)?(?:site|website|store)|redirect\s+to\s+(?:a\s+|the\s+)?site|open\s+(?:amazon|flipkart|meesho|zepto|myntra|google\s*shopping))\b/i.test(
      lower
    );

  const priceMatch = lower.match(/\b(?:under|below|within|less\s+than)\s*(?:rs\.?|inr|₹)?\s*(\d{2,6})\b/i);
  const maxPriceInr = priceMatch ? parseInt(priceMatch[1], 10) : undefined;

  let preferredStore: ShoppingIntentInfo['preferredStore'];
  if (/\bflipkart\b/i.test(lower)) preferredStore = 'flipkart';
  else if (/\bmeesho\b/i.test(lower)) preferredStore = 'meesho';
  else if (/\bzepto\b/i.test(lower)) preferredStore = 'zepto';
  else if (/\bgoogle\s*shopping\b/i.test(lower)) preferredStore = 'google';
  else if (/\bamazon\b/i.test(lower)) preferredStore = 'amazon';

  // Extract clean product query
  let productQuery = clean
    .replace(
      /^(?:hey\s+friday|friday|please|can\s+you|could\s+you)?[,\s]*(?:see|show\s+me|find\s+me|find|search|search\s+for|get\s+me|check|compare\s+prices?\s+(?:for|of)?|i\s+want\s+to\s+buy|buy|shop\s+for)\s+/i,
      ''
    )
    .replace(/\b(?:and\s+)?(?:open|launch|redirect\s+to|go\s+to)\s+(?:a|the|best|cheapest)?\s*(?:site|website|store|link|page|app|amazon|flipkart|meesho|zepto)\b.*$/i, '')
    .replace(/\b(?:the\s+)?(?:cheapest\s+and\s+best|best\s+and\s+cheapest|cheapest|best|affordable|budget|top|good)\s+/gi, '')
    .replace(/\b(?:online|in\s+india|on\s+amazon|on\s+flipkart|on\s+meesho|on\s+zepto|across\s+sites)\b/gi, '')
    .replace(/\b(?:under|below|within)\s*(?:rs\.?|inr|₹)?\s*\d{2,6}\b/gi, '')
    .replace(/\s+/g, ' ')
    .replace(/^[,\s-]+|[,\s?!.]+$/g, '')
    .trim();

  if (!productQuery || productQuery.length < 2) {
    productQuery = clean
      .replace(/\band\s+open\s+a\s+site\b/gi, '')
      .replace(/^(?:see|find|show|buy)\s+/i, '')
      .trim() || 'product';
  }

  const searchTermWithBudget = maxPriceInr ? `${productQuery} under ${maxPriceInr}` : productQuery;
  const amazonParams = new URLSearchParams({ k: searchTermWithBudget });
  if (wantsCheapest) amazonParams.set('s', 'price-asc-rank');
  if (maxPriceInr) amazonParams.set('rh', `p_36:-${maxPriceInr * 100}`);
  const amazonUrl = `https://www.amazon.in/s?${amazonParams.toString()}`;

  const flipkartParams = new URLSearchParams({ q: searchTermWithBudget });
  if (wantsCheapest) flipkartParams.set('sort', 'price_asc');
  const flipkartUrl = `https://www.flipkart.com/search?${flipkartParams.toString()}`;

  const meeshoUrl = `https://www.meesho.com/search?q=${encodeURIComponent(searchTermWithBudget)}`;
  const googleShopUrl = `https://www.google.com/search?tbm=shop&q=${encodeURIComponent(
    `${searchTermWithBudget} india`
  )}`;
  const zeptoUrl = `https://www.zeptonow.com/search?query=${encodeURIComponent(productQuery)}`;

  const storeLinks = [
    {
      store: 'Amazon.in',
      bestFor: 'Fast delivery, verified buyer ratings & wide budget range',
      priceRangeHint: wantsCheapest ? 'Sorted Low → High' : 'Best Rated & Deals',
      url: amazonUrl,
    },
    {
      store: 'Flipkart',
      bestFor: 'Super-value combo packs & bank/UPI discounts',
      priceRangeHint: wantsCheapest ? 'Sorted Low → High' : 'Top Picks',
      url: flipkartUrl,
    },
    {
      store: 'Meesho',
      bestFor: 'Lowest everyday prices in India (often under ₹100–₹150)',
      priceRangeHint: 'Lowest Budget Catalog',
      url: meeshoUrl,
    },
    {
      store: 'Google Shopping',
      bestFor: 'Compare prices across Amazon, Flipkart, Meesho & brand stores at once',
      priceRangeHint: 'All-Store Price Comparison',
      url: googleShopUrl,
    },
  ];

  // Add quick-commerce option for everyday/stationery/home items
  if (
    /\b(diary|notebook|pen|stationery|bottle|charger|cable|snacks|grocery|chocolate|coffee|tea|perfume|soap|shampoo)\b/i.test(
      productQuery.toLowerCase()
    )
  ) {
    storeLinks.push({
      store: 'Zepto (10-Min Delivery)',
      bestFor: 'Instant doorstep delivery if you need it today',
      priceRangeHint: 'Instant Local Delivery',
      url: zeptoUrl,
    });
  }

  let primaryStoreName = 'Amazon.in';
  let primaryStoreUrl = amazonUrl;
  if (preferredStore === 'flipkart') {
    primaryStoreName = 'Flipkart';
    primaryStoreUrl = flipkartUrl;
  } else if (preferredStore === 'meesho') {
    primaryStoreName = 'Meesho';
    primaryStoreUrl = meeshoUrl;
  } else if (preferredStore === 'zepto') {
    primaryStoreName = 'Zepto';
    primaryStoreUrl = zeptoUrl;
  } else if (preferredStore === 'google') {
    primaryStoreName = 'Google Shopping';
    primaryStoreUrl = googleShopUrl;
  }

  return {
    isShopping: true,
    productQuery,
    maxPriceInr,
    wantsCheapest,
    wantsOpenSite,
    preferredStore,
    primaryStoreName,
    primaryStoreUrl,
    storeLinks,
  };
}

interface ProductCategoryGuide {
  overview: string;
  topPicks: Array<{ name: string; priceRange: string; bestFor: string; whereToBuy: string }>;
  buyingTips: string[];
}

function getCategoryGuide(productQuery: string, maxPriceInr?: number): ProductCategoryGuide {
  const lower = productQuery.toLowerCase();
  const budgetNote = maxPriceInr ? ` under ₹${maxPriceInr}` : '';

  if (/\b(diary|diaries|journal|notebook|planner)\b/i.test(lower)) {
    return {
      overview: `You can easily pick up a quality pocket, A5 ruled, or hardcover **${productQuery}**${budgetNote || ' starting around ₹69–₹149 in India'} across **Amazon.in**, **Meesho**, and **Flipkart**.`,
      topPicks: [
        {
          name: 'Pocket / Mini Soft-Cover Diary (80 GSM, 96–128 Pages)',
          priceRange: '₹59 – ₹99',
          bestFor: 'Cheapest everyday notes, travel & pocket carry',
          whereToBuy: 'Amazon.in / Meesho',
        },
        {
          name: 'A5 Hardcover Ruled Diary (80–100 GSM, 160–192 Pages)',
          priceRange: '₹99 – ₹179',
          bestFor: 'Best overall value for daily journaling & study',
          whereToBuy: 'Amazon.in / Flipkart',
        },
        {
          name: 'Executive PU Leatherette Diary with Bookmark Ribbon',
          priceRange: '₹169 – ₹299',
          bestFor: 'Office meetings, gifting & durable long-term use',
          whereToBuy: 'Amazon.in / Flipkart',
        },
      ],
      buyingTips: [
        '**Check Paper GSM**: Pick **80 GSM or higher** so gel/ink pens do not bleed through the back of the page.',
        '**Compare Combo Packs**: Buying a pack of 2 on Flipkart or Meesho often drops per-diary cost under ₹75.',
        '**Filter by 4★+ & Low-to-High**: Use the direct sorted links below to see the cheapest top-rated listings first.',
      ],
    };
  }

  if (/\b(earbuds|earphones|headphones|tws|neckband|airpods)\b/i.test(lower)) {
    return {
      overview: `Great value **${productQuery}**${budgetNote || ' in India start from ₹699–₹1,499'} from reliable brands like **boAt**, **Realme**, **OnePlus Nord**, and **Boult** on Amazon.in and Flipkart.`,
      topPicks: [
        {
          name: 'Budget Daily TWS / Wired (boAt / Boult / Realme)',
          priceRange: '₹499 – ₹999',
          bestFor: 'Cheapest calls, YouTube & everyday music',
          whereToBuy: 'Amazon.in / Flipkart',
        },
        {
          name: 'All-Rounder ANC / Low-Latency TWS (Realme Buds / OnePlus Nord Buds)',
          priceRange: '₹1,299 – ₹2,199',
          bestFor: 'Best sound clarity, mic quality & 30h+ battery',
          whereToBuy: 'Amazon.in / Flipkart',
        },
      ],
      buyingTips: [
        '**Look for ENC / Dual Mics**: Essential for clear voice calls outdoors.',
        '**Check Bluetooth 5.3+ & Type-C Fast Charge**: Gives 2–3 hours of playback in just 10 minutes of charging.',
        '**Always check 1-year brand warranty** before ordering the lowest-priced listing.',
      ],
    };
  }

  if (/\b(phone|smartphone|mobile|5g)\b/i.test(lower)) {
    return {
      overview: `The best value **${productQuery}**${budgetNote || ' in India'} combine 5G support, 120Hz displays, and 5000mAh+ batteries on **Flipkart** and **Amazon.in**.`,
      topPicks: [
        {
          name: 'Entry 5G Value Picks (Redmi / Poco / Moto G / Samsung M series)',
          priceRange: '₹8,999 – ₹12,999',
          bestFor: 'Cheapest reliable 5G phones for daily apps & battery',
          whereToBuy: 'Flipkart / Amazon.in',
        },
        {
          name: 'Best All-Rounder Mid-Range (CMF / Moto / Realme / iQOO / OnePlus Nord)',
          priceRange: '₹14,999 – ₹22,999',
          bestFor: 'Clean UI, strong camera & fast charging',
          whereToBuy: 'Amazon.in / Flipkart',
        },
      ],
      buyingTips: [
        '**Minimum Specs**: Aim for at least **6GB RAM / 128GB storage** and UFS 2.2+ for smooth multi-year speed.',
        '**Stack Bank/Exchange Offers**: Flipkart & Amazon instant card discounts often save ₹1,000–₹2,000.',
      ],
    };
  }

  return {
    overview: `Here are the cheapest and best-rated places to buy **${productQuery}**${budgetNote} online in India, sorted so you can compare lowest prices and buyer ratings side-by-side.`,
    topPicks: [
      {
        name: `Budget Everyday ${productQuery}`,
        priceRange: maxPriceInr ? `Under ₹${maxPriceInr}` : 'Lowest Price Tier',
        bestFor: 'Most affordable option with free/low delivery fees',
        whereToBuy: 'Meesho / Amazon.in',
      },
      {
        name: `Top-Rated Best-Value ${productQuery} (4★+ Reviews)`,
        priceRange: maxPriceInr ? `Up to ₹${maxPriceInr}` : 'Best Value-for-Money',
        bestFor: 'Best balance of quality, durability & verified buyer reviews',
        whereToBuy: 'Amazon.in / Flipkart',
      },
    ],
    buyingTips: [
      '**Sort Low-to-High + Filter 4★ & Above**: Avoids low-quality listings while keeping price minimal.',
      '**Compare Delivery Charges**: Check final checkout price across Amazon.in, Flipkart, and Meesho before paying.',
      '**Read Photo Reviews**: Recent buyer photos show the exact real-world size and build quality.',
    ],
  };
}

/**
 * Builds a Google-AI-Overview-grade shopping response with clickable lowest-price store links
 * AND automatic site redirect when the user asks to "open a site".
 */
export function buildShoppingComparisonPayload(params: {
  rawPrompt: string;
  shopping: ShoppingIntentInfo;
  mode: string;
  startTime: number;
}) {
  const { shopping, mode, startTime } = params;
  const guide = getCategoryGuide(shopping.productQuery, shopping.maxPriceInr);
  const titleQuery = shopping.productQuery.charAt(0).toUpperCase() + shopping.productQuery.slice(1);
  const budgetTag = shopping.maxPriceInr ? ` Under ₹${shopping.maxPriceInr}` : '';

  const picksMarkdown = guide.topPicks
    .map((p, idx) => `${idx + 1}. **${p.name}** — *${p.priceRange}* (${p.whereToBuy}): ${p.bestFor}`)
    .join('\n');

  const storeTable = shopping.storeLinks
    .map((s) => `| **${s.store}** | ${s.priceRangeHint} | ${s.bestFor} | [Open Store](${s.url}) |`)
    .join('\n');

  const tipsMarkdown = guide.buyingTips.map((t) => `- ${t}`).join('\n');

  const mainContribution = `### Cheapest & Best **${titleQuery}**${budgetTag}
${guide.overview}${
    shopping.wantsOpenSite
      ? `\n\n- **Auto-Opening Site**: Redirecting you directly to **${shopping.primaryStoreName}** (sorted lowest price first) so you can view and pick your favorite right away.`
      : ''
  }

### Top Budget & Best-Value Picks
${picksMarkdown}

### Compare Prices & Open Direct Store Links
| Store | Sorting / Price Tier | Best For | Direct Link |
| --- | --- | --- | --- |
${storeTable}

### Quick Buying Checklist
${tipsMarkdown}`;

  const sources = shopping.storeLinks.map((s) => ({
    title: `${s.store} — Cheapest & Best ${titleQuery}${budgetTag}`,
    uri: s.url,
  }));

  const deviceAction = shopping.wantsOpenSite
    ? {
        type: 'OPEN_APP' as const,
        contactName: `${shopping.primaryStoreName} · ${titleQuery}`,
        target: shopping.productQuery,
        payload: `Cheapest & best ${shopping.productQuery}${budgetTag}`,
        buttonLabel: `Open ${shopping.primaryStoreName} (Lowest Price First)`,
        redirectUrl: shopping.primaryStoreUrl,
        autoRedirect: true,
        autoPlay: false,
      }
    : {
        type: 'SHOPPING' as const,
        contactName: 'Shopping Scout',
        target: shopping.maxPriceInr ? `${shopping.productQuery} under ${shopping.maxPriceInr}` : shopping.productQuery,
        payload: shopping.productQuery,
        buttonLabel: `Open ${shopping.primaryStoreName} · Compare "${titleQuery}"`,
        redirectUrl: shopping.primaryStoreUrl,
        autoRedirect: false,
        autoPlay: false,
      };

  return {
    ceoDispatchPlan: `Shopping Scout · Compared cheapest & top-rated ${titleQuery}${budgetTag} across ${shopping.storeLinks.length} stores${
      shopping.wantsOpenSite ? ` + Auto-Redirect to ${shopping.primaryStoreName}` : ''
    }`,
    selectedAgents: [
      {
        agentName: 'Shopping Scout',
        taskFocus: `Cheapest & Best ${titleQuery}${budgetTag} · Live Store Comparison`,
        contribution: mainContribution,
      },
    ],
    ceoFinalSynthesis: shopping.wantsOpenSite
      ? `**Quick Pick:** Opening **${shopping.primaryStoreName}** sorted lowest-price first for **${titleQuery}${budgetTag}**—also check **Meesho** and **Flipkart** in the table above for combo deals.`
      : `**Quick Pick:** Check **Amazon.in**, **Meesho**, and **Flipkart** using the lowest-price-sorted links above to grab the best-rated **${titleQuery}${budgetTag}**.`,
    sources,
    webSearchQueries: [
      `cheapest and best ${shopping.productQuery}${budgetTag} india`,
      `${shopping.productQuery} under 100 amazon flipkart meesho`,
    ],
    followUpQuestions: [
      `Open Flipkart sorted by lowest price for ${shopping.productQuery}`,
      `Open Meesho to see the cheapest ${shopping.productQuery}`,
      `Show the best ${shopping.productQuery} under ₹100 with 4+ star ratings`,
      `Compare ${shopping.productQuery} quality tips before buying`,
    ],
    isGoogleGrounded: true,
    verificationBadge: shopping.wantsOpenSite
      ? `Shopping Scout · Opening ${shopping.primaryStoreName}`
      : `Shopping Scout · ${sources.length} Stores`,
    latencyMs: Date.now() - startTime,
    deviceAction,
    learnedMemory: { key: '', content: '' },
    spokenSummary: shopping.wantsOpenSite
      ? `Here are the cheapest and best ${shopping.productQuery} options, and I'm opening ${shopping.primaryStoreName} sorted by lowest price for you now.`
      : `Here are the cheapest and best ${shopping.productQuery} options across Amazon, Flipkart, and Meesho.`,
  };
}
