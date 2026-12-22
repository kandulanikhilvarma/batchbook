// Word lists shared by the build and the browser, so both sort companies the same way.
const list = (entries) => entries.map(([name, test]) => ({ name, test }));

// How a product works.
export const APPROACHES = list([
  ['Voice agents', /\b(voice|phone calls?|call cent(er|re)s?|receptionist)\b/i],
  ['AI agents', /\b(agents?|agentic|copilot|ai (employee|assistant|worker)s?)\b/i],
  ['Marketplace', /\b(marketplaces?|on-demand)\b/i],
  ['Open source', /\bopen[- ]source\b/i],
  ['API', /\b(apis?|sdks?)\b/i],
  ['Robots', /\b(robots?|robotics?|autonomous|drones?)\b/i],
  ['Computer vision', /\b(computer vision|cameras?|image recognition|video analysis)\b/i],
  ['Analytics', /\b(analytics|insights?|forecast(ing)?|dashboards?|business intelligence)\b/i],
  ['Payments and credit', /\b(payments?|cards?|billing|payroll|payouts?|lending|loans?|financing|banking)\b/i],
  ['Compliance', /\b(compliance|compliant|audits?|regulat(ory|ion|ed)|kyc|soc ?2)\b/i],
  ['Sensors and devices', /\b(hardware|sensors?|wearables?|iot|devices?)\b/i],
  ['Community', /\b(community|communities|social( network| media)?|creators?)\b/i],
  ['Coaching and simulation', /\b(simulat(ion|or|e)|training|coaching|tutor(ing)?)\b/i],
]);

// Who it is for.
export const FIELDS = list([
  ['Accounting', /\b(accounting|accountants?|bookkeeping|tax(es)?|cfos?|finance teams?)\b/i],
  ['Clinics and hospitals', /\b(clinics?|hospitals?|doctors?|physicians?|patients?|healthcare providers?|digital health|health tech)\b/i],
  ['Construction', /\b(construction|contractors?|builders)\b/i],
  ['Defense', /\b(defen[cs]e|military)\b/i],
  ['Drug discovery', /\b(drug discovery|therapeutics?|biotech|pharma|clinical trials?)\b/i],
  ['Energy and climate', /\b(energy|climate|solar|carbon|climatetech|renewable|batter(y|ies))\b/i],
  ['Factories', /\b(manufacturing|manufacturers?|factory|factories|industrial)\b/i],
  ['Farming', /\b(agriculture|farm(s|ers|ing)?|crops?|livestock)\b/i],
  ['Games', /\b(gaming|games?|gamers?)\b/i],
  ['Government', /\b(government|govtech|civic|public sector|cities)\b/i],
  ['Hiring and HR', /\b(recruit(ing|ers?|ment)|hr|hiring|human resources|hr tech)\b/i],
  ['Home services', /\b(home services|plumb(ers|ing)|hvac|homeowners?|cleaning)\b/i],
  ['Insurance', /\binsur/i],
  ['Law', /\b(legal|law|lawyers?|legaltech|attorneys?)\b/i],
  ['Logistics', /\b(logistics|freight|trucking|supply chain|shipping|warehouses?)\b/i],
  ['Older people', /\b(seniors?|elderly|aging|older adults|caregivers?)\b/i],
  ['Real estate', /\b(real estate|proptech|landlords?|property managers?|housing)\b/i],
  ['Restaurants and food', /\b(restaurants?|food|grocer(y|ies)|kitchens?)\b/i],
  ['Schools and learning', /\b(schools?|students?|teachers?|education|edtech|universities)\b/i],
  ['Shops and brands', /\b(retail(ers)?|e-?commerce|merchants?|brands?|shopify)\b/i],
  ['Travel', /\b(travel|hotels?|airlines?|tourism|hospitality)\b/i],
]);

const DESK_WORK = ['Accounting', 'Hiring and HR', 'Law'];
const POOR_FIT = {
  Robots: [...DESK_WORK, 'Insurance', 'Games'],
  'Computer vision': [...DESK_WORK, 'Games'],
  'Sensors and devices': [...DESK_WORK, 'Games'],
  'Payments and credit': ['Drug discovery', 'Defense'],
  Community: ['Defense', 'Accounting'],
  Marketplace: ['Defense'],
};
// Pairs that are rare because they make little sense, not because nobody has looked.
export const plausible = (approach, field) => !POOR_FIT[approach]?.includes(field);

export const describe = (c, keywords) => `${c.one} ${c.tags.join(' ')} ${keywords.join(' ')}`;

const MOTIONS = [
  ['Talk to sales first', /\b(demo|sales|quote|call|meeting|briefing|expert|talk to|speak|consultation|contact|get in touch)\b/i],
  ['Join a waitlist', /\b(wait-?list|early access|request access|request (an )?invite)\b/i],
  ['Download it', /\b(download|install|get the app|app store|add to (chrome|slack))\b/i],
  ['Buy it now', /\b(shop|order|buy|add to cart)\b/i],
  ['Start on your own', /\b(get started|start|sign up|try|create|build|open an account|play|deploy|free)\b/i],
];
export const motion = (button) => (button ? MOTIONS.find(([, test]) => test.test(button))?.[0] ?? null : null);
