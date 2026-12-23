// <ij-store-cta app="tonvault" placement="hero" locale="en" tone="white">
//   …a generated fragment from dist/store/…
// </ij-store-cta>
//
// The fragment does the work and needs no JavaScript: badge, campaign link,
// click event and the facts line are in the served HTML, where crawlers and AI
// assistants read them. There is one per placement and tone, so a site that
// pastes the right file needs no element at all (#63). This element adjusts
// a fragment that was pasted once and reused:
//
//   placement  sets data-umami-event-placement.
//   locale     sets data-umami-event-locale.
//   tone       black or white, for a site whose mode does not follow the
//              system. Echolume is always dark. Without it the badge follows
//              the visitor's setting. It does nothing for an app in two stores,
//              whose badges are black everywhere (#127).
//
// Left empty, it renders the fragment itself from the registry, for a site with
// no build step. That copy exists only after JavaScript runs, so crawlers miss
// it; the fragment is the better path where a site can take it.
//
// Light DOM throughout: the badge has to stay in the page, styleable by the site
// and visible to the crawlers it is for.

import { badgeHtml, badgeFile } from './store.js';
import { REGISTRY, BADGE_WIDTHS } from './store-registry.js';

export class IjStoreCta extends HTMLElement {
  static observedAttributes = ['placement', 'locale', 'tone'];

  connectedCallback() {
    if (!this.querySelector('.ij-store')) this.renderFromRegistry();
    this.apply();
  }

  attributeChangedCallback() {
    if (this.isConnected) this.apply();
  }

  renderFromRegistry() {
    const id = this.getAttribute('app');
    const app = REGISTRY.apps.find(a => a.id === id);
    if (!app?.store) {
      console.error('[ij-store-cta]', `no store entry for app "${id}" in apps.json`);
      return;
    }
    const wanted = this.getAttribute('locale') || (document.documentElement.lang || 'en').split('-')[0];
    const code = app.store.locales.includes(wanted) ? wanted : 'en';
    this.innerHTML = badgeHtml(app, code, {
      placement: this.getAttribute('placement') || 'hero',
      tone: this.getAttribute('tone'),
      badges: { base: new URL('../../badges/', import.meta.url).href, width: f => BADGE_WIDTHS[f] },
    });
  }

  apply() {
    const links = [...this.querySelectorAll('.ij-store-badge')];
    if (!links.length) return;
    const placement = this.getAttribute('placement');
    const loc = this.getAttribute('locale');
    for (const a of links) {
      if (placement) a.setAttribute('data-umami-event-placement', placement);
      if (loc) a.setAttribute('data-umami-event-locale', loc);
    }

    const tone = this.getAttribute('tone');
    if (tone !== 'black' && tone !== 'white') return;
    if (links.length > 1) return;
    const [link] = links;
    const img = link.querySelector('img');
    const box = this.querySelector('.ij-store');
    const app = REGISTRY.apps.find(a => a.id === box?.dataset.ijStore);
    if (!img || !app) return;
    const file = badgeFile(app.store.platform, box.dataset.ijStoreLocale || 'en', tone);
    img.src = new URL(file, img.src).href;
    link.querySelector('source')?.remove();
  }
}

if (!customElements.get('ij-store-cta')) customElements.define('ij-store-cta', IjStoreCta);
