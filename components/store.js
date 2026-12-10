// The store button, from the registry: the link with its campaign, the click
// event, the badge and the facts line. Pure (no DOM, no fetch), so build.js
// writes the fragments with it, <ij-store-cta> renders with it, and the
// contract tests check it without a browser.
//
// Every site used to hand-write all of this, and each copy drifted on its own:
// campaign parameters missing on four sites, the click event on two, a price
// wrong on one, an OS requirement wrong on another (#58).

// Apple's campaign: one provider token for the portfolio, and ct=site per site
// rather than per page: Apple only reports a campaign after five first-time
// downloads, so splitting it per page would hide every number.
export const CAMPAIGN = { pt: '128512007', ct: 'site' };
export const README_CT = 'github';
const MEDIA_TYPE = { 'app-store': '8', 'mac-app-store': '12' };
const OS_NAME = { 'app-store': 'iOS', 'mac-app-store': 'macOS' };
// An App Store app that runs on iPad only names iPadOS, as the store does:
// "os": "iPadOS" in its store entry (#126).
export const OS_OVERRIDES = { 'app-store': ['iOS', 'iPadOS'], 'mac-app-store': ['macOS'] };

// A page locale: which App Store storefront its price comes from, which badge
// Apple localised for it, and the words around them. English pages quote the
// US store; a translated page quotes its own country's (owner, #58).
export const LOCALES = {
  en: { front: 'us', badge: 'en-us', free: 'Free', once: 'once', orLater: 'or later', download: 'Download',
        trial: (days, price) => `Free to try for ${days} days, then ${price} once`,
        alt: { 'app-store': 'Download on the App Store', 'mac-app-store': 'Download on the Mac App Store', 'chrome-web-store': 'Available in the Chrome Web Store' } },
  da: { front: 'dk', badge: 'da-dk', free: 'Gratis', once: 'engangskøb', orLater: 'eller nyere', download: 'Hent',
        trial: (days, price) => `Gratis at prøve i ${days} dage, derefter ${price} som engangskøb`,
        alt: { 'app-store': 'Hent i App Store' } },
  de: { front: 'de', badge: 'de-de', free: 'Kostenlos', once: 'einmalig', orLater: 'oder neuer', download: 'Laden',
        alt: { 'app-store': 'Laden im App Store' } },
  es: { front: 'es', badge: 'es-es', free: 'Gratis', once: 'pago único', orLater: 'o posterior', download: 'Descargar',
        alt: { 'app-store': 'Descárgalo en el App Store' } },
  fr: { front: 'fr', badge: 'fr-fr', free: 'Gratuit', once: 'achat unique', orLater: 'ou version ultérieure', download: 'Télécharger',
        alt: { 'app-store': 'Télécharger dans l’App Store' } },
  nb: { front: 'no', badge: 'no-no', free: 'Gratis', once: 'engangskjøp', orLater: 'eller nyere', download: 'Last ned',
        alt: { 'app-store': 'Last ned på App Store' } },
  sv: { front: 'se', badge: 'sv-se', free: 'Gratis', once: 'engångsköp', orLater: 'eller senare', download: 'Hämta',
        alt: { 'app-store': 'Hämta i App Store' } },
};
LOCALES.no = LOCALES.nb;   // Norwegian pages say either

// Each storefront's currency, for the JSON-LD Offer. Apple writes the US price
// with a decimal point and the European ones with a decimal comma.
const CURRENCY = { us: 'USD', dk: 'DKK', de: 'EUR', es: 'EUR', fr: 'EUR', no: 'NOK', se: 'SEK' };

// Where a fragment sits on the page, written to the click event. The nav is not
// one of them: its call to action is a text link (navLinkHtml), not a badge.
export const PLACEMENTS = ['hero', 'midpage', 'footer'];
export const TONES = ['black', 'white'];

// The fragment's file name in dist/store/. The hero, and a badge that follows
// the visitor's light or dark setting, are the defaults and add nothing:
//   wodrounds.da.html, wodrounds.da.midpage.html, wodrounds.da.footer.white.html
export function fragmentName(id, code, { placement = 'hero', tone } = {}) {
  return [id, code, placement === 'hero' ? null : placement, tone].filter(Boolean).join('.') + '.html';
}

export function locale(code) {
  const l = LOCALES[code];
  if (!l) throw new Error(`No store locale "${code}"`);
  return l;
}

// The store page, with the campaign. ct says where the link sits: 'site' on
// the app's own site, 'github' in its README (#107). The Chrome Web Store has
// no campaign of Apple's kind, so the site's link is the listing itself; the
// README's carries utm_source, which the Web Store's dashboard reads.
export function storeLink(store, ct = CAMPAIGN.ct) {
  if (store.platform === 'chrome-web-store') {
    const listing = `https://chromewebstore.google.com/detail/${store.slug}/${store.id}`;
    return ct === CAMPAIGN.ct ? listing : `${listing}?utm_source=${ct}`;
  }
  const mt = MEDIA_TYPE[store.platform];
  if (!mt) throw new Error(`Unknown store platform "${store.platform}"`);
  return `https://apps.apple.com/app/id${store.id}?pt=${CAMPAIGN.pt}&ct=${ct}&mt=${mt}`;
}

// A free download that unlocks with a one-time in-app purchase after a trial
// (#114). price stays the store's own word, "Free", so check-store-facts can
// still compare it with Apple's lookup; trial holds what the lookup cannot see:
//   "price": { "us": "Free" },
//   "trial": { "days": 14, "then": { "us": "$9.99" } }
// The facts line names the trial and the unlock, and the Offer carries the
// unlock's price, so neither tells a visitor the app is simply free.
function unlock(store, l, code) {
  const t = store.trial;
  if (!t) return null;
  if (store.price?.[l.front] !== 'Free') throw new Error(`"${store.id}" has a trial, so its ${l.front} price must be "Free"`);
  if (!Number.isInteger(t.days) || t.days < 1) throw new Error(`"${store.id}" trial.days must be a whole number of days`);
  const then = t.then?.[l.front];
  if (typeof then !== 'string' || !/\d/.test(then)) throw new Error(`No ${l.front} unlock price for "${store.id}"'s trial (locale ${code})`);
  if (!l.trial) throw new Error(`No trial wording for locale ${code}`);
  return { days: t.days, then };
}

// "$2.99 once · iOS 16 or later". The price is the store's own wording for that
// storefront, so it can be compared with Apple's lookup as a string.
export function factsLine(store, code) {
  const l = locale(code);
  const raw = store.price?.[l.front];
  if (raw === undefined) throw new Error(`No ${l.front} price for "${store.id}" (locale ${code})`);
  const u = unlock(store, l, code);
  const price = u ? l.trial(u.days, u.then) : raw === 'Free' ? l.free : `${raw} ${l.once}`;
  if (!OS_NAME[store.platform]) return price;
  const version = String(store.minOS).replace(/(\.0)+$/, '');
  return `${price} · ${store.os ?? OS_NAME[store.platform]} ${version} ${l.orLater}`;
}

// Which badge file, for a platform, locale and tone. Apple localises the App
// Store badge; the Mac App Store and Chrome Web Store badges ship in English.
export function badgeFile(platform, code, tone) {
  if (platform === 'chrome-web-store') return tone === 'white' ? 'chrome-web-store-border.png' : 'chrome-web-store.png';
  const loc = platform === 'app-store' ? locale(code).badge : 'en-us';
  const name = platform === 'app-store' ? 'app-store' : 'mac-app-store';
  return `${name}-${tone}-${loc}.svg`;
}

// Apple's minimum is 40 px. Google's badge carries its words small inside a lot
// of space, and 58 px is the smallest size Google itself publishes (206 x 58);
// at 40 the words cannot be read.
export function badgeHeight(platform) {
  return platform === 'chrome-web-store' ? 58 : 40;
}

export function badgeAlt(platform, code) {
  return locale(code).alt[platform] ?? LOCALES.en.alt[platform];
}

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function eventAttrs(store, placement, code) {
  return `data-umami-event="store-click" data-umami-event-store="${esc(store.platform)}" ` +
    `data-umami-event-placement="${esc(placement)}" data-umami-event-locale="${esc(code)}"`;
}

// The badge and the facts line. With no tone, the badge follows the visitor's
// setting: black on a light page, white on a dark one. A site whose mode does
// not follow the system (Echolume is always dark) takes a fixed tone instead,
// one <img> with no <source>, so the served HTML is right without JavaScript.
// Height per badgeHeight().
//   badges = { base: 'https://…/badges/', width: file => width at 40 px tall }
export function badgeHtml(app, code, { placement = 'hero', tone, badges }) {
  const s = app.store;
  const src = t => esc(badges.base + badgeFile(s.platform, code, t));
  const height = badgeHeight(s.platform);
  const width = Math.round(badges.width(badgeFile(s.platform, code, 'black')) * height / 40);
  const img = t => `<img src="${src(t)}" alt="${esc(badgeAlt(s.platform, code))}" width="${width}" height="${height}">`;
  const badge = TONES.includes(tone)
    ? [`    ${img(tone)}`]
    : [
        `    <picture>`,
        `      <source srcset="${src('white')}" media="(prefers-color-scheme: dark)">`,
        `      ${img('black')}`,
        `    </picture>`,
      ];
  return [
    `<div class="ij-store" data-ij-store="${esc(app.id)}" data-ij-store-locale="${esc(code)}">`,
    `  <a class="ij-store-badge" href="${esc(storeLink(s))}" ${eventAttrs(s, placement, code)}>`,
    ...badge,
    `  </a>`,
    `  <p class="ij-store-facts">${esc(factsLine(s, code))}</p>`,
    `</div>`,
  ].join('\n');
}

// A README's store block (#107): the hero's badge, link and facts line, for a
// repo's README on GitHub, followed by the app's site. GitHub keeps <picture>
// and follows its own light or dark theme with it, but strips class, data-*
// and scripts, so the block carries no click event; ct=github tells the
// README's visitors apart instead. The badge URL is absolute, because the block
// is pasted into other repos. A blank line would end GitHub's HTML block and
// turn the rest into Markdown, so there is none.
//   badges = { base: 'https://…/badges/', width: file => width at 40 px tall }
export function readmeHtml(app, code, { badges }) {
  const s = app.store;
  const src = t => esc(badges.base + badgeFile(s.platform, code, t));
  const height = badgeHeight(s.platform);
  const width = Math.round(badges.width(badgeFile(s.platform, code, 'black')) * height / 40);
  return [
    `<p>`,
    `  <a href="${esc(storeLink(s, README_CT))}"><picture>`,
    `    <source media="(prefers-color-scheme: dark)" srcset="${src('white')}">`,
    `    <img src="${src('black')}" alt="${esc(badgeAlt(s.platform, code))}" width="${width}" height="${height}">`,
    `  </picture></a>`,
    `  <br>`,
    `  ${esc(factsLine(s, code))} · <a href="${esc(app.url)}">${esc(new URL(app.url).host)}</a>`,
    `</p>`,
  ].join('\n');
}

// The JSON-LD Offer for the page's storefront: the value of a SoftwareApplication's
// "offers", so the structured data quotes the same price as the facts line, and
// for an app with a trial, the unlock's. The url is the plain store page; the
// campaign is for visitors who click, and a search engine reading the markup is
// not one.
export function offer(store, code) {
  const l = locale(code);
  if (store.price?.[l.front] === undefined) throw new Error(`No ${l.front} price for "${store.id}" (locale ${code})`);
  const raw = unlock(store, l, code)?.then ?? store.price[l.front];
  let price = '0';
  if (raw !== 'Free') {
    const digits = raw.replace(/[^\d.,]/g, '');
    price = l.front === 'us' ? digits.replace(/,/g, '') : digits.replace(/\./g, '').replace(',', '.');
    if (!/^\d+(\.\d{2})?$/.test(price)) throw new Error(`Cannot read the price "${raw}" for "${store.id}"`);
  }
  const url = store.platform === 'chrome-web-store' ? storeLink(store) : `https://apps.apple.com/app/id${store.id}`;
  return { '@type': 'Offer', price, priceCurrency: CURRENCY[l.front], url };
}

// The nav's call to action is a text link, not a badge: Apple allows one badge
// per layout, never as the dominant element. Same link, same event.
export function navLinkHtml(app, code) {
  const s = app.store;
  return `<a slot="cta" href="${esc(storeLink(s))}" ${eventAttrs(s, 'nav', code)}>${esc(locale(code).download)}</a>`;
}

// Safari's Smart App Banner, for an iPhone app or a Mac app with an iPhone
// sibling. Null when there is nothing on iPhone to point at.
export function smartBannerHtml(app, registry) {
  const s = app.store;
  let id = s.platform === 'app-store' ? s.id : null;
  if (!id && s.iphoneSibling) id = registry.apps.find(a => a.id === s.iphoneSibling)?.store?.id ?? null;
  return id ? `<meta name="apple-itunes-app" content="app-id=${esc(id)}">` : null;
}
