export interface AislemateMetaItem {
  readonly label: string;
  readonly value: string;
}

export interface AislemateDecisionDetail {
  readonly label: string;
  readonly text: string;
}

export interface AislemateDesignDecision {
  readonly number: string;
  readonly title: string;
  readonly placeholderLabel: string;
  readonly details: readonly AislemateDecisionDetail[];
}

export const AISLEMATE_CASE_STUDY = {
  eyebrow: 'CONCEPT DESIGN · MOBILE APP',
  title: 'Aislemate: A smart grocery shopping app',
  subtitle:
    'An in-store grocery companion that connects planning, navigation, item validation, and self-checkout into one seamless experience, powered by real-time POS data and crowd intelligence.',
  metadata: [
    { label: 'Role', value: 'Researcher, UI Designer' },
    { label: 'Timeline', value: '4 Weeks' },
    { label: 'Nature', value: 'Concept Design, Mobile App' },
    { label: 'Methods', value: 'Surveys, Interviews, Competitor Analysis' },
  ] as readonly AislemateMetaItem[],
  summary: [
    {
      label: 'Problem',
      value:
        "Shoppers walk into stores blind: no idea where items are, whether they're in stock, or how long checkout will take.",
    },
    {
      label: 'Solution',
      value:
        'A companion app that turns your shopping list into an aisle-by-aisle route, builds your bill as you scan, and lets you pay with one tap.',
    },
    {
      label: 'Scope',
      value:
        'Three core flows designed end to end: list to basket, search to basket, and discover. Focused on the in-store experience, not delivery.',
    },
  ] as readonly AislemateMetaItem[],
  problemStatement: {
    paragraphs: [
      "Quick commerce has set expectations for speed and visibility. But in physical stores, shoppers still walk in without knowing where items are, whether they're in stock, or how long checkout will take.",
      'Even small shopping trips turn into time-consuming tasks, with people walking through multiple aisles and waiting in unpredictable queues.',
      'Despite this, the in-store experience, where most grocery shopping in India still happens, remains largely unsupported by digital products.',
    ],
    hmw: 'How might we bring the speed and convenience of online grocery shopping to the in-store experience?',
  },
  userResearch: {
    introParagraphs: [
      "Before moving into design, I conducted detailed user research to understand users' needs, behaviours, and shopping preferences. Rather than designing based on assumptions, I prioritised uncovering user motivations, pain points, and decision-making patterns to ensure design decisions were grounded in real user needs.",
      'To build a balanced understanding, I combined qualitative and quantitative research methods, using interviews to capture emotional context and survey data to validate patterns with measurable insights.',
    ],
    goals: [
      "Understand shoppers' planning behaviours before entering a supermarket.",
      'Identify the biggest pain points during in-store navigation and product discovery.',
      'Explore how shoppers manage shopping lists and remember items throughout their trip.',
    ],
    qualitative: [
      "For qualitative research, I held informal chats, both face-to-face and virtual, averaging 20 minutes each and powered by countless cups of tea, to learn more about their shopping journey. Rather than asking scripted questions, I encouraged people to talk through their real shopping experience, which helped uncover candid behaviours and pain points they often didn't consciously notice.",
      'People usually open up more in relaxed conversations than in formal interviews. So I kept the setup casual, more like tea, stories, and room to rant than a structured Q&A.',
    ],
    quantitative: [
      'To support interview insights with measurable data, I created an online survey and gathered responses from 60+ participants aged 20–55, including working professionals, homemakers, and students who regularly shop at retail stores.',
      'To capture diverse perspectives, the survey was shared across WhatsApp groups of family, friends, college communities, and office colleagues, helping reach people with varied shopping habits and routines.',
      'The survey explored shopping behaviour, planning patterns, product discovery challenges, checkout experiences, and openness to mobile-assisted shopping.',
    ],
    surveyInsightsIntro:
      'While interviews uncovered personal experiences and emotions, survey responses helped measure how common those frustrations were. Four patterns stood out across participants:',
    surveyInsights: [
      'Most respondents said finding a product takes longer than deciding to buy it.',
      'A majority keep a list in some form, yet still forget items or backtrack.',
      'Many said checkout queues disrupt or shorten their trip.',
      'Nearly all were open to using a mobile app inside the store.',
    ],
    competitorIntro:
      'I reviewed how existing apps support shoppers, and found a gap between planning, finding and paying.',
    competitors: [
      {
        label: 'Delivery apps (e.g. Blinkit, Zepto, BigBasket)',
        value: 'strong discovery and speed, but no in-store support.',
      },
      {
        label: 'Scan-and-go apps (e.g. Walmart Scan & Go)',
        value: 'solve checkout, but not finding items.',
      },
      {
        label: 'Retailer apps',
        value: 'mostly promotions and loyalty, with little navigation.',
      },
    ] as readonly AislemateMetaItem[],
    competitorGap:
      'Gap: no product connects the list, the route and the checkout into one flow.',
    takeaways: [
      'Finding products is harder than choosing them',
      'Lists help people remember, but not navigate',
      'Shoppers lose time walking and backtracking',
      'Mobile assistance is widely accepted',
      'Queues and checkout disrupt the shopping flow',
      'Users want shopping to feel faster and simpler',
    ],
  },
  uxSolution: {
    paragraphs: [
      'Instead of building another delivery app, I focused on what actually happens inside the store. The goal was simple: help people get in, find what they need, and get out without wasting time.',
      'So the experience was designed to connect everything into one flow, instead of leaving users to figure things out on their own.',
      'This came down to three key parts:',
    ],
    pillars: [
      'Turning shopping lists into something you can actually use inside the store',
      'Helping people find items without walking every aisle or asking for help',
      'Reducing guesswork with real-time info, like product details and checkout wait time',
    ],
  },
  ideation: {
    subheading: 'Earliest form of user flows',
    body: 'My first flow treated checkout as a separate stage after shopping. While sketching it, I realised the cart could build as the user picks items, which removed an entire step and led to the scan-as-you-pick approach.',
  },
  wireframes: {
    body: 'I translated ideas into mid-fidelity wireframes early, before committing to visual design. This helped me test the core flows and catch structural issues before they became expensive to fix at the hi-fi stage.',
  },
  uiDesign: {
    intro:
      'Based on early research, I identified three core flows that cover most in-store shopping behaviours:',
    flows: [
      {
        label: 'List to basket',
        value:
          'Create a shopping list → navigate in-store → scan items → self-checkout',
      },
      {
        label: 'Search to basket',
        value:
          'Search for a product → view aisle location and stock → navigate → scan → checkout',
      },
      {
        label: 'Discover',
        value:
          'Browse deals, check crowd timings, and explore recipes while planning the visit',
      },
    ] as readonly AislemateMetaItem[],
    decisions: [
      {
        number: '01',
        title: 'Three ways to create a list',
        placeholderLabel: 'Design Decision 1 UI screens placeholder',
        details: [
          {
            label: 'Insight',
            text: "People already keep grocery lists in different ways, like WhatsApp, notes, or photos, and won't rewrite them.",
          },
          {
            label: 'Decision',
            text: "Instead of changing that habit, the app supports it. Users can type, paste, or scan a list. The scan option turns a handwritten list into items, so there's no need to rewrite anything.",
          },
          {
            label: 'Considered',
            text: 'A single in-app list builder. It would be cleaner, but it forces a behaviour change.',
          },
          {
            label: 'Tradeoff',
            text: 'Handwriting recognition will sometimes misread items, so scanned items are shown for quick confirmation before the list is saved.',
          },
        ],
      },
      {
        number: '02',
        title: 'List items map to aisles and guide you through the store',
        placeholderLabel: 'Design Decision 2 UI screens placeholder',
        details: [
          {
            label: 'Insight',
            text: 'Lists help people remember but not navigate, so shoppers backtrack.',
          },
          {
            label: 'Decision',
            text: 'Once a list is saved, each item is linked to a store location and arranged into a simple walking route. The "Up next" bar shows what to pick next, where to go, and how far it is.',
          },
          {
            label: 'Why this matters',
            text: 'Without this, the list is just a checklist. With it, the list becomes a navigation system. This is the product\'s core value proposition: the moment where the app saves real time and reduces the cognitive load of remembering "where did I see that?"',
          },
          {
            label: 'Considered',
            text: 'A full store map with a pin for every item. It looks impressive but demands attention while walking and pushing a trolley.',
          },
          {
            label: 'Tradeoff',
            text: "A fixed route doesn't suit shoppers who browse, so users can skip or reorder items and the route recalculates.",
          },
          {
            label: 'Edge case',
            text: 'If stock data is wrong, an item can be marked "not found" and removed from the route.',
          },
        ],
      },
      {
        number: '03',
        title:
          'Scan as you pick, because "checkout is already done by the time you\'re done shopping"',
        placeholderLabel: 'Design Decision 3 UI screens placeholder',
        details: [
          {
            label: 'Insight',
            text: 'Queues break the shopping flow, and the wait is unpredictable.',
          },
          {
            label: 'Decision',
            text: "As users pick items, they scan the barcode and the cart builds automatically in the background. By the time they're done, the bill is ready. Payment takes a single tap, with no queue and no re-scanning.",
          },
          {
            label: 'Considered',
            text: "Smart carts or camera-based item detection. Both need hardware the store doesn't have.",
          },
          {
            label: 'Tradeoff',
            text: 'Self-scanning relies on shopper honesty, so stores will want a spot check or random audit at exit. I designed the shopper side and flagged this as a store-side requirement.',
          },
          {
            label: 'Edge case',
            text: "If a barcode doesn't work, users can enter the product number manually, so checkout doesn't get blocked.",
          },
        ],
      },
      {
        number: '04',
        title: 'Search and product details are designed for in-store use',
        placeholderLabel: 'Design Decision 4 UI screens placeholder',
        details: [
          {
            label: 'Insight',
            text: 'In a store, people need a fast answer to "where is it, and should I buy it", not a long product page.',
          },
          {
            label: 'Decision',
            text: 'When users search for a product, the result shows what matters inside the store: aisle location, shelf position, stock, expiry, price, and a short, useful description. A "Navigate" action takes them directly to the item.',
          },
          {
            label: 'Why this matters',
            text: "In a store, users don't need long product pages. They need quick, relevant information. Showing the right details at the right time helps them decide faster without walking around or overthinking.",
          },
          {
            label: 'Considered',
            text: 'Reviews, ratings and full descriptions. I cut them because they slow decisions at the shelf.',
          },
          {
            label: 'Tradeoff',
            text: "Showing less information means users must trust the data, so accuracy depends on deeper POS integration (see What's Next).",
          },
        ],
      },
      {
        number: '05',
        title: 'The home screen as a planning tool',
        placeholderLabel: 'Design Decision 5 UI screens placeholder',
        details: [
          {
            label: 'Insight',
            text: 'People want to avoid queues but have no way of knowing when a store is busy.',
          },
          {
            label: 'Decision',
            text: 'Instead of promotions, the home screen helps users decide when and where to shop. It shows crowd timings upfront so users can avoid peak hours, and lets them compare nearby stores by distance and opening status. This helps users plan their visit before leaving home, saving time and avoiding long queues.',
          },
          {
            label: 'Considered',
            text: 'A deals-first home screen, which is the convention in retail apps.',
          },
          {
            label: 'Tradeoff',
            text: 'Less promotional space has a business cost, so deals live in the Discover flow instead.',
          },
        ],
      },
    ] as readonly AislemateDesignDecision[],
  },
  validation: {
    intro:
      "This is a concept project, so I haven't tested it with live shoppers. If I took it forward, I would measure:",
    metrics: [
      'Time from store entry to exit, compared with a normal trip',
      'List completion rate (items found out of items listed)',
      'Time spent at checkout',
      'Scan failure rate and manual-entry fallback usage',
    ],
    nextStep:
      'Next step: a moderated prototype test with 5–6 shoppers inside a real store.',
  },
  whatsNext: [
    'Improve the real-time accuracy of stock, crowd data, and aisle mapping through deeper POS integration.',
    'Expand accessibility with features like voice-guided navigation and simplified interactions for elderly users.',
    'Introduce smarter assistance, like recipe-based lists and in-store product comparison, to support better decisions.',
  ],
  closingCta: {
    heading: 'Interested in working together?',
    body: "Shoot me an email if you'd like to chat.",
  },
} as const;
