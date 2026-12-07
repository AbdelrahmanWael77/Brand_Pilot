/* Company knowledge categories, shared by the server (server/extract.js) and the web app.
   Copied from CATS / CAT_ORDER / REQ in public/index.html (the old page keeps its own copy until switch-over;
   test/extract.test.js fails if the two drift). `keys` are the heading words the rules engine files under the
   category; `meaning` is the one-line description given to the AI model. */

/** `meaning` is absent for the two company-CV categories: the server's AI reading does not use them (yet). */
export type Category = { id: string; en: string; ar: string; keys: string[]; meaning?: string };

export const CATS: Category[] = [
  /* Added in front by the old page's company-CV feature (CATS.unshift, public/index.html 4913). */
  { "id": "projects", "en": "Projects & experience (company CV)", "ar": "المشاريع والخبرات (السيرة المؤسسية)", "keys": ["project", "case stud", "portfolio", "experience", "track record", "المشاريع", "سابقة الأعمال", "الخبرات"] },
  { "id": "industries", "en": "Industries served", "ar": "القطاعات التي نخدمها", "keys": ["industr", "sector", "القطاعات"] },
  {
    "id": "model",
    "en": "Business model",
    "ar": "نموذج العمل",
    "keys": [
      "business model",
      "نموذج العمل"
    ],
    "meaning": "how the company earns money: who pays, for what, how it is sold"
  },
  {
    "id": "acquisition",
    "en": "Customer acquisition",
    "ar": "اكتساب العملاء",
    "keys": [
      "acquisition",
      "lead source",
      "اكتساب"
    ],
    "meaning": "how customers find and contact the company today"
  },
  {
    "id": "campaigns",
    "en": "Past campaigns",
    "ar": "حملات سابقة",
    "keys": [
      "campaign",
      "الحملات"
    ],
    "meaning": "marketing campaigns the company has already run"
  },
  {
    "id": "personality",
    "en": "Brand personality",
    "ar": "شخصية العلامة",
    "keys": [
      "personality",
      "شخصية"
    ],
    "meaning": "character traits of the brand"
  },
  {
    "id": "tone",
    "en": "Tone of voice",
    "ar": "نبرة الصوت",
    "keys": [
      "tone",
      "voice",
      "نبرة"
    ],
    "meaning": "how the brand writes and speaks"
  },
  {
    "id": "themes",
    "en": "Content themes",
    "ar": "موضوعات المحتوى",
    "keys": [
      "content theme",
      "post theme",
      "themes",
      "content topics",
      "موضوعات المحتوى",
      "مواضيع المحتوى"
    ],
    "meaning": "recurring topics of the company's posts and content"
  },
  {
    "id": "pillars",
    "en": "Messaging pillars",
    "ar": "محاور الرسائل",
    "keys": [
      "pillar",
      "messaging",
      "محاور"
    ],
    "meaning": "the few main messages the company repeats"
  },
  {
    "id": "ctas",
    "en": "Calls to action",
    "ar": "أزرار الإجراء",
    "keys": [
      "call to action",
      "cta",
      "الدعوة"
    ],
    "meaning": "the exact wording of an action the reader is asked to take"
  },
  {
    "id": "channels",
    "en": "Marketing channels",
    "ar": "القنوات التسويقية",
    "keys": [
      "channel",
      "القنوات"
    ],
    "meaning": "channels the company uses to reach people"
  },
  {
    "id": "offers",
    "en": "Offers",
    "ar": "العروض",
    "keys": [
      "offer",
      "pricing",
      "trial",
      "العرض",
      "الأسعار"
    ],
    "meaning": "offers, prices, trials, packages, discounts"
  },
  {
    "id": "restrictions",
    "en": "Restrictions",
    "ar": "قيود معتمدة",
    "keys": [
      "restriction",
      "قيود"
    ],
    "meaning": "things the company says it must not say or do in marketing"
  },
  {
    "id": "claims",
    "en": "Promotional claims",
    "ar": "ادعاءات ترويجية",
    "keys": [
      "claim",
      "ادعاء"
    ],
    "meaning": "rankings, guarantees, percentages, customer counts, awards"
  },
  {
    "id": "brandid",
    "en": "Brand identity",
    "ar": "الهوية البصرية",
    "keys": [
      "color",
      "colour",
      "typography",
      "font",
      "الألوان"
    ],
    "meaning": "colours, fonts, logo rules"
  },
  {
    "id": "competitors",
    "en": "Competitors & alternatives",
    "ar": "المنافسون والبدائل",
    "keys": [
      "competitor",
      "alternative",
      "المنافس"
    ],
    "meaning": "named competitors or alternatives customers compare with"
  },
  {
    "id": "products",
    "en": "Products & services",
    "ar": "المنتجات والخدمات",
    "keys": [
      "feature",
      "product",
      "service",
      "المميزات",
      "الخدمات",
      "المنتجات"
    ],
    "meaning": "what the company sells or delivers"
  },
  {
    "id": "audiences",
    "en": "Target audiences",
    "ar": "الجمهور المستهدف",
    "keys": [
      "who it is for",
      "audience",
      "customers",
      "target",
      "الجمهور",
      "العملاء"
    ],
    "meaning": "who the company sells to"
  },
  {
    "id": "markets",
    "en": "Geographic markets",
    "ar": "الأسواق الجغرافية",
    "keys": [
      "market",
      "location",
      "الأسواق"
    ],
    "meaning": "cities, countries or regions served"
  },
  {
    "id": "diff",
    "en": "Competitive differentiation",
    "ar": "التميّز التنافسي",
    "keys": [
      "differentiation",
      "different",
      "ما يميز"
    ],
    "meaning": "what the company says makes it different from alternatives"
  },
  {
    "id": "value",
    "en": "Value propositions",
    "ar": "القيمة المقدَّمة",
    "keys": [
      "why ",
      "value",
      "benefit",
      "لماذا"
    ],
    "meaning": "the benefit a customer gets"
  },
  {
    "id": "positioning",
    "en": "Website positioning",
    "ar": "تموضع الموقع",
    "keys": [
      "positioning",
      "tagline"
    ],
    "meaning": "the tagline or one-line statement of what the company is"
  },
  {
    "id": "overview",
    "en": "Company overview",
    "ar": "نبذة عن الشركة",
    "keys": [
      "about",
      "overview",
      "history",
      "mission",
      "نبذة",
      "من نحن"
    ],
    "meaning": "what the company is and does, its history and mission"
  }
];

/** The order categories are shown in. */
export const CAT_ORDER: string[] = ["overview","model","products","projects","industries","audiences","markets","value","diff","positioning","personality","tone","pillars","themes","ctas","offers","channels","acquisition","campaigns","claims","restrictions","brandid","competitors"];

/** The 9 essential questions: a category without an approved fact is an open question. */
export const REQ: { cat: string; en: string; ar: string }[] = [
  {
    "cat": "overview",
    "en": "What does the company do, in one or two sentences?",
    "ar": "ماذا تفعل الشركة في جملة أو جملتين؟"
  },
  {
    "cat": "products",
    "en": "Which products or services do you sell?",
    "ar": "ما المنتجات أو الخدمات التي تبيعها؟"
  },
  {
    "cat": "audiences",
    "en": "Who are your best customers?",
    "ar": "من هم أفضل عملائك؟"
  },
  {
    "cat": "markets",
    "en": "Which cities or countries do you serve?",
    "ar": "ما المدن أو الدول التي تخدمها؟"
  },
  {
    "cat": "diff",
    "en": "Why do customers choose you over alternatives?",
    "ar": "لماذا يختارك العملاء بدلاً من البدائل؟"
  },
  {
    "cat": "tone",
    "en": "How should the brand sound?",
    "ar": "كيف يجب أن تبدو نبرة العلامة؟"
  },
  {
    "cat": "ctas",
    "en": "What is the one action you most want visitors to take?",
    "ar": "ما الإجراء الأهم الذي تريد من الزائر اتخاذه؟"
  },
  {
    "cat": "acquisition",
    "en": "How do customers currently find and contact you?",
    "ar": "كيف يجدك العملاء ويتواصلون معك حالياً؟"
  },
  {
    "cat": "competitors",
    "en": "Which alternatives do customers compare you with?",
    "ar": "ما البدائل التي يقارنك بها العملاء؟"
  }
];
