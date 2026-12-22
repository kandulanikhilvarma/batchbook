import { plain } from './text.mjs';

// Palettes that site builders inject whether or not the designer used them.
const BUILDER_COLORS = new Set(['#f78da7', '#cf2e2e', '#ff6900', '#fcb900', '#7bdcb5', '#00d084', '#8ed1fc', '#0693e3', '#abb8c3', '#9b51e0', '#3898ec', '#2895f7', '#0082f3', '#0099ff', '#0000ee', '#ff0000', '#0000ff', '#00ff00', '#ffff00', '#1877f2', '#1da1f2', '#0a66c2']);

const NOT_FONTS = /^(inherit|initial|unset|revert|none|normal|sans|sans-?serif|serif|monospace|cursive|fantasy|emoji|math|system-ui|ui-.*|-apple-system|blinkmacsystemfont|arial.*|helvetica.*|verdana|tahoma|georgia|times.*|courier.*|consolas|menlo|monaco|sfmono.*|sf .*|segoe.*|apple color.*|noto color.*|roboto fallback|.*fallback.*|.*icons?.*|.*awesome.*|swiper.*|slick|dashicons|eicons|webflow-.*|.*glyph.*|material symbols.*|katex.*|.*placeholder.*|var\(.*|trebuchet.*|lucida.*|liberation.*|dejavu.*|impact|cantarell|oxygen.*|ubuntu.*|fira sans|droid sans|open-?sans fallback|w-.*|fontello|icomoon|social.*|text-security.*|blwf.*|wght .*|fa (brands|solid|regular).*|opsz.*)$/i;

export const TECH = [
  ['Next.js', 'Framework', /\/_next\/|__NEXT_DATA__/],
  ['Nuxt', 'Framework', /\/_nuxt\/|__NUXT__/],
  ['Astro', 'Framework', /\/_astro\/|<astro-island|content="Astro v/i],
  ['Gatsby', 'Framework', /id="___gatsby"/],
  ['SvelteKit', 'Framework', /\/_app\/immutable\//],
  ['Remix / React Router', 'Framework', /__remixContext|__reactRouterContext/],
  ['TanStack Start', 'Framework', /\$_TSR|__TSR_/],
  ['Framer', 'Site builder', /framerusercontent\.com|data-framer-/],
  ['Webflow', 'Site builder', /data-wf-(page|site)|website-files\.com/],
  ['WordPress', 'Site builder', /\/wp-content\/|\/wp-includes\//],
  ['Squarespace', 'Site builder', /static1\.squarespace\.com|squarespace-cdn/],
  ['Wix', 'Site builder', /static\.wixstatic\.com|parastorage\.com/],
  ['Shopify', 'Site builder', /cdn\.shopify\.com/],
  ['Lovable', 'Site builder', /lovable\.(app|dev)\/|lovable-uploads/],
  ['Tailwind CSS', 'Styling', /--tw-[a-z]|class="[^"]*\b(?:md|lg|sm):(?:flex|grid|px-|py-|text-|w-|hidden|block)/],
  ['GSAP', 'Motion', /\bgsap\b|ScrollTrigger/],
  ['Lottie', 'Motion', /lottie/i],
  ['Rive', 'Motion', /\.riv\b|@rive-app/],
  ['Three.js', 'Motion', /three(\.module)?(\.min)?\.js|THREE\.WebGLRenderer/],
  ['Google Analytics / Tag Manager', 'Analytics', /googletagmanager\.com|google-analytics\.com/],
  ['PostHog', 'Analytics', /posthog/i],
  ['Segment', 'Analytics', /cdn\.segment\.com/],
  ['Mixpanel', 'Analytics', /mixpanel/i],
  ['Amplitude', 'Analytics', /amplitude\.com|amplitude\.getInstance/],
  ['Plausible', 'Analytics', /plausible\.io/],
  ['Hotjar', 'Analytics', /hotjar/i],
  ['Microsoft Clarity', 'Analytics', /clarity\.ms/],
  ['HubSpot', 'Growth', /js\.hs-scripts\.com|hsforms\.net|js\.hsforms/],
  ['Intercom', 'Growth', /widget\.intercom\.io|intercomSettings/],
  ['Crisp', 'Growth', /client\.crisp\.chat/],
  ['Calendly', 'Growth', /calendly\.com/],
  ['Cal.com', 'Growth', /https:\/\/(app\.)?cal\.com\//],
  ['Typeform', 'Growth', /typeform\.com/],
  ['Tally', 'Growth', /tally\.so/],
  ['Stripe', 'Payments', /js\.stripe\.com|buy\.stripe\.com/],
  ['Clerk', 'Auth', /clerk\.(accounts|com\/npm)|@clerk\//],
  ['Sentry', 'Monitoring', /browser\.sentry-cdn\.com|sentry-trace|ingest\.(us\.)?sentry\.io/],
  ['Sanity', 'Content', /cdn\.sanity\.io/],
  ['Contentful', 'Content', /ctfassets\.net/],
];

const HOSTING = [
  ['Vercel', (h) => h.has('x-vercel-id')],
  ['Netlify', (h) => h.has('x-nf-request-id')],
  ['Cloudflare', (h) => h.has('cf-ray')],
  ['CloudFront', (h) => h.has('x-amz-cf-id')],
  ['GitHub Pages', (h) => h.has('x-github-request-id')],
  ['Fly.io', (h) => h.has('fly-request-id')],
];

const hex2 = (n) => Math.round(Math.min(255, Math.max(0, n))).toString(16).padStart(2, '0');

export function toHex(value) {
  const v = value.trim().toLowerCase();
  let m = v.match(/^#([0-9a-f]{3})[0-9a-f]?$/);
  if (m) return `#${[...m[1]].map((c) => c + c).join('')}`;
  m = v.match(/^#([0-9a-f]{6})(?:[0-9a-f]{2})?$/);
  if (m) return `#${m[1]}`;
  m = v.match(/^rgba?\(\s*(\d{1,3})[\s,]+(\d{1,3})[\s,]+(\d{1,3})/);
  if (m) return `#${hex2(+m[1])}${hex2(+m[2])}${hex2(+m[3])}`;
  m = v.match(/^hsla?\(\s*([\d.]+)(?:deg)?[\s,]+([\d.]+)%[\s,]+([\d.]+)%/);
  if (m) {
    const [h, s, l] = [+m[1], +m[2] / 100, +m[3] / 100];
    const f = (n) => {
      const k = (n + h / 30) % 12;
      return 255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)));
    };
    return `#${hex2(f(0))}${hex2(f(8))}${hex2(f(4))}`;
  }
  if (v === 'white') return '#ffffff';
  if (v === 'black') return '#000000';
  return null;
}

export function hsl(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (!d) return { h: 0, s: 0, l };
  const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: h * 60, s: d / (1 - Math.abs(2 * l - 1)), l };
}

const COLOR = /#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3})\b(?![\w-])|(?:rgb|hsl)a?\([^)]{5,40}\)/gi;

export function palette(css) {
  const counts = new Map();
  for (const [raw] of css.matchAll(COLOR)) {
    const hex = toHex(raw);
    if (!hex || BUILDER_COLORS.has(hex)) continue;
    const { s, l } = hsl(hex);
    if (s < 0.28 || l < 0.14 || l > 0.86) continue;
    counts.set(hex, (counts.get(hex) ?? 0) + 1);
  }
  const chosen = [];
  for (const [hex] of [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))) {
    const a = hsl(hex);
    const close = chosen.some((other) => {
      const b = hsl(other);
      const dh = Math.min(Math.abs(a.h - b.h), 360 - Math.abs(a.h - b.h));
      return dh < 18 && Math.abs(a.l - b.l) < 0.16;
    });
    if (!close) chosen.push(hex);
    if (chosen.length === 5) break;
  }
  return chosen;
}

export function background(html, css) {
  const variables = new Map();
  for (const [, name, value] of css.matchAll(/(--[\w-]+)\s*:\s*([^;}{]{1,80})/g)) if (!variables.has(name)) variables.set(name, value.trim());
  const resolve = (value, depth = 0) => {
    const v = value.trim().replace(/\s*!important$/, '');
    const reference = v.match(/^var\(\s*(--[\w-]+)/);
    if (reference && depth < 4 && variables.has(reference[1])) return resolve(variables.get(reference[1]), depth + 1);
    return toHex(v);
  };
  const inline = html.match(/<body[^>]*style="[^"]*background(?:-color)?:\s*([^;"]+)/i)?.[1];
  const rules = [...css.matchAll(/(?:^|[},;\s])(?:html\s*,\s*)?body\s*(?:,[^{}]{0,60})?\{([^}]*)\}/g)]
    .map(([, body]) => body.match(/background(?:-color)?\s*:\s*([^;}]+)/)?.[1])
    .filter(Boolean);
  for (const candidate of [inline, ...rules.reverse()].filter(Boolean)) {
    const hex = resolve(candidate);
    if (hex) return hex;
  }
  return null;
}

export function fonts(html, css) {
  const counts = new Map();
  const add = (raw, weight) => {
    const name = raw
      .split(',')[0]
      .replace(/!important/g, '')
      .replace(/["'\\]/g, '')
      .trim()
      .replace(/^__(.+?)_[0-9a-f]{6}$/i, '$1')
      .replace(/_/g, ' ')
      .replace(/\s+(variable|vf|var)$/i, '')
      .replace(/[-\s](regular|medium|semi-?bold|bold|light|book|roman|normal|black|thin)$/i, '')
      .trim();
    if (!name || name.length > 32 || !/^[a-z0-9][\w .+-]*$/i.test(name) || NOT_FONTS.test(name) || /[0-9a-f]{8,}/i.test(name) || /^(?=.*\d)(?=.*[a-z])(?=.*[A-Z])[A-Za-z0-9]{12,}$/.test(name)) return;
    const k = name.toLowerCase();
    const entry = counts.get(k) ?? { name, n: 0 };
    entry.n += weight;
    counts.set(k, entry);
  };
  for (const [, families] of html.matchAll(/fonts\.googleapis\.com\/css2?\?([^"'>]+)/g)) {
    for (const [, family] of families.matchAll(/family=([^:&|]+)/g)) {
      try {
        add(decodeURIComponent(family.replace(/\+/g, ' ')), 5);
      } catch {
        continue;
      }
    }
  }
  const usage = css.replace(/@font-face\s*\{[^}]*\}/gi, ' ');
  for (const [, value] of usage.matchAll(/(?:font-family|--[\w-]*font[\w-]*)\s*:\s*([^;}{]{2,160})/gi)) {
    if (/["',]|font-family/.test(value) || /^[A-Z]/.test(value.trim())) add(value, 1);
  }
  return [...counts.values()].sort((a, b) => b.n - a.n || a.name.localeCompare(b.name)).slice(0, 3).map((f) => f.name);
}

const attribute = (tag, name) => {
  const m = tag.match(new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i'));
  return m ? m[1] ?? m[2] ?? m[3] : '';
};

function metas(html) {
  const map = new Map();
  for (const [tag] of html.matchAll(/<meta\b[^>]*>/gi)) {
    const k = (attribute(tag, 'property') || attribute(tag, 'name')).toLowerCase();
    if (k && !map.has(k)) map.set(k, attribute(tag, 'content'));
  }
  return map;
}

const CTA = /^(get|start|try|book|request|schedule|sign up|join|download|install|contact|talk|see|watch|create|build|explore|learn|view|open|launch|apply|shop|order|buy|deploy|read|claim|find|connect|register|play|hire|discover|browse|subscribe|add to|speak|demo|run|donate)\b/i;
const ONE_WORD_CTA = /^(download|subscribe|donate|join|apply|install|play|shop|start)$/i;
const NOT_CTA = /cookie|privacy|menu|navigation|search|close|skip|language|preferences|settings|terms/i;

// Animated buttons and headings hold their text twice, once for each state.
export const once = (text) => text.replace(/^(.{5,}?)(?:\s+\1)+$/, '$1').trim();

export function callToAction(html) {
  const body = html.replace(/<(script|style|noscript)\b[\s\S]*?<\/\1>/gi, ' ').slice(0, 400_000);
  const counts = new Map();
  for (const [, , inner] of body.matchAll(/<(a|button)\b[^>]*>([\s\S]{1,1500}?)<\/\1>/gi)) {
    const label = once(plain(inner).replace(/[→›»↗>]+\s*$/, '').trim());
    if (label.length < 3 || label.length > 28 || !CTA.test(label) || NOT_CTA.test(label)) continue;
    if (!label.includes(' ') && !ONE_WORD_CTA.test(label)) continue;
    const k = label.toLowerCase();
    const entry = counts.get(k) ?? { label, n: 0, order: counts.size };
    entry.n++;
    counts.set(k, entry);
  }
  const generic = (l) => /^(learn|read|see|view|explore|find|discover|watch)\b/i.test(l);
  const best = [...counts.values()].sort((a, b) => generic(a.label) - generic(b.label) || b.n - a.n || a.order - b.order)[0];
  return best?.label ?? null;
}

const NOT_FEATURE = /^(what we (do|offer)|who we (are|work)|how we work|meet (the|our)|our [\w&-]+( [\w&-]+)?$|built for$|covered by|supported by|getting started|why it matters|more information|thank you|explore our|works? with us|build with us|partner with us|the (problem|challenge|solution)$|shop by|recent |estimated total|industries we)|word for it|open roles|speak for themselves|own words|success stories|customer stories|pregunt|pergunt|see (it|how it) (in action|works)|ask us|create your account|to be loved|cookie|privacy|terms of|no results|and more$|what.s new|are saying|businesses trust|see customer|product tour|newsletter|subscribe|testimonial|frequently asked|\bfaqs?\b|questions|follow us|contact|sign up|sign in|log ?in|get started|get in touch|book a|request a|schedule a|\bdemo\b|join (us|our|the)|trusted by|loved by|backed by|our (team|investors|customers|partners|story|mission|values|clients)|careers|we're hiring|latest|\bblog\b|\bnews\b|press|resources|quick links|site ?map|navigation|\bmenu\b|ready to|try it|start (free|building|now|today)|learn more|read more|coming soon|copyright|all rights|as seen|featured in|what (people|our|customers|users).*(say|think)|case stud|page not found|404|javascript|select your|choose your|loading|shopping cart|your cart|company$|^(about|product|products|solutions|legal|social|support|company|pricing|home|features|how it works|use cases|integrations|customers|partners|team|benefits|overview|developers|enterprise|industries|platform|locations?|address|email|phone|links|explore|connect|community|docs|documentation|download|testimonials|services|investors|why us|results|monthly|yearly|free|pro|basic|starter|business|team|growth|scale|custom|premium)$/i;

export const isFeature = (text) => !NOT_FEATURE.test(text);

// Section headings are where a company lists what its product does.
export function features(html, h1 = '') {
  const body = html.replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style|noscript|svg|nav|footer|template)\b[\s\S]*?<\/\1>/gi, ' ').slice(0, 900_000);
  const seen = new Set([h1.toLowerCase().replace(/[^a-z0-9]/g, '')]);
  const found = [];
  for (const [, , inner] of body.matchAll(/<(h[23])\b[^>]*>([\s\S]{1,2000}?)<\/\1>/gi)) {
    const text = once(plain(inner)).replace(/^[\d.\s/)|#-]+(?=[A-Z])/, '').replace(/[.:→›\s]+$/, '');
    const letters = text.toLowerCase().replace(/[^a-z0-9]/g, '');
    const count = text.split(' ').length;
    if (text.length < 9 || text.length > 90 || count < 2 || count > 14 || /\?$/.test(text) || !isFeature(text)) continue;
    if (!/^[\x20-\x7e\u00a0-\u024f\u2010-\u2026\u2122]+$/.test(text) || (text.match(/[\d$%]/g) ?? []).length > text.length / 4) continue;
    if (/^["'“]/.test(text) || seen.has(letters)) continue;
    seen.add(letters);
    found.push(text);
    if (found.length === 8) break;
  }
  return found.length > 1 ? found : [];
}

export function extractSite({ html, css, headers, url }) {
  const meta = metas(html);
  const styles = [css, ...[...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1])].join('\n');
  const inlineStyles = [...html.matchAll(/\sstyle="([^"]{4,400})"/gi)].map((m) => m[1]).join(';\n');
  const allCss = `${styles}\n${inlineStyles}`;
  const links = {};
  const markup = html.replace(/\\\//g, '/');
  const pick = (name, pattern, build) => {
    const m = markup.match(pattern);
    if (m) links[name] = build(m[1]);
  };
  pick('linkedin', /linkedin\.com\/company\/([\w%.-]{2,80})/i, (s) => `https://www.linkedin.com/company/${s}`);
  pick('x', /["'](?:https?:)?\/\/(?:www\.)?(?:twitter|x)\.com\/(?!intent|share|home|hashtag|search|i\/)@?(\w{2,15})(?=["'/?])/i, (s) => `https://x.com/${s}`);
  pick('github', /["']https?:\/\/(?:www\.)?github\.com\/(?!features|login|about|marketplace|sponsors|orgs\/|apps\/)([\w-]{2,39})(?=["'/?#])/i, (s) => `https://github.com/${s}`);
  const hrefs = [...html.matchAll(/<a\b[^>]*?\shref\s*=\s*["']([^"']{1,300})["']/gi)].map((m) => m[1].toLowerCase());
  const has = (pattern) => hrefs.some((h) => pattern.test(h));
  const pages = [
    ['Pricing', /\/pricing|#pricing|\/plans\b/],
    ['Docs', /\/docs|\/\/docs\.|\/documentation|\/developers?\b/],
    ['Changelog', /\/changelog|\/\/changelog\.|\/releases\b|\/whats-new/],
    ['Blog', /\/blog|\/\/blog\./],
    ['Customers', /\/customers|\/case-stud|\/customer-stories/],
    ['Careers', /\/careers|\/jobs\b|ashbyhq|greenhouse\.io|lever\.co|workatastartup/],
    ['Security', /\/security|\/trust\b|\/\/trust\./],
  ].filter(([, p]) => has(p)).map(([label]) => label);

  let image = null;
  try {
    const raw = plain(meta.get('og:image') || meta.get('twitter:image') || '');
    const resolved = raw ? new URL(raw, url) : null;
    if (resolved?.protocol === 'https:' && resolved.href.length < 300) image = resolved.href;
  } catch {
    image = null;
  }

  const haystack = `${html}\n${css.slice(0, 400_000)}`;
  return {
    title: plain(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? '', 120) || null,
    h1: plain(once(plain(html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1] ?? '')), 160) || null,
    desc: plain(plain(meta.get('description') || meta.get('og:description') || ''), 220) || null,
    cta: callToAction(html),
    features: features(html, plain(html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1] ?? '')),
    bg: background(html, allCss),
    colors: palette(allCss),
    fonts: fonts(html, allCss),
    tech: TECH.filter(([, , p]) => p.test(haystack)).map(([n]) => n),
    hosting: HOSTING.find(([, test]) => test(headers))?.[0] ?? null,
    pages,
    links,
    image,
  };
}

const PARKED = /(domain (name )?(is |may be )?for sale|buy this domain|this domain is parked|parkingcrew|sedoparking|hugedomains|dan\.com|afternic|domain has expired|godaddy\.com\/forsale|account (has been )?suspended)/i;
const BLOCKED = /(just a moment\.\.\.|attention required|access denied|verify you are human|checking your browser|enable javascript and cookies|vercel security checkpoint)/i;

export function pageProblem(html) {
  if (PARKED.test(html.slice(0, 60_000))) return 'parked';
  if (BLOCKED.test(html.slice(0, 20_000)) && html.length < 60_000) return 'blocked';
  if (html.length < 400) return 'empty';
  return null;
}

export function robotsAllowsRoot(text) {
  let groups = [];
  let current = null;
  for (const line of text.split(/\r?\n/)) {
    const m = line.replace(/#.*/, '').match(/^\s*(user-agent|allow|disallow)\s*:\s*(.*?)\s*$/i);
    if (!m) continue;
    const field = m[1].toLowerCase();
    if (field === 'user-agent') {
      if (!current || current.rules.length) groups.push((current = { agents: [], rules: [] }));
      current.agents.push(m[2].toLowerCase());
    } else if (current) {
      current.rules.push([field, m[2]]);
    }
  }
  const own = groups.filter((g) => g.agents.some((a) => a.includes('batchbook')));
  groups = own.length ? own : groups.filter((g) => g.agents.includes('*'));
  const rules = groups.flatMap((g) => g.rules);
  const blocked = rules.some(([f, p]) => f === 'disallow' && /^\/\*?$/.test(p));
  const allowed = rules.some(([f, p]) => f === 'allow' && /^\/\*?\$?$/.test(p));
  return !blocked || allowed;
}
