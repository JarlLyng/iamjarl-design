// Which cross-links does a given site's footer show?
//
// Pure: no DOM, no fetch, no globals. The custom element is a rendering shell
// over this, so the part with actual decisions in it is testable with the
// repo's plain-assertion harness and no browser.

export const DEFAULT_OPTIONS = {
  // Categories with few members would render a near-empty list, so top up from
  // the rest of the registry, least-linked first. See topUps below.
  minLinks: 3,
  // Side projects are in the registry so the data is complete, but shipped
  // products are what a footer sells. Flip this to widen the net.
  include: ['shipped'],
};

// How many other apps an app's own category already reaches. An app in a
// two-member category is seen by one footer; one in a four-member category by
// three. It is where an app's count of links starts before the top-up (see
// topUps), and the order a footer lists its top-up in.
export function categoryReach(apps, app) {
  if (!app.category) return Number.MAX_SAFE_INTEGER;
  return apps.filter(a => a.category === app.category && a.id !== app.id).length;
}

// The top-up, balanced across the whole portfolio (#126). Footers take their
// turn in id order, and each tops up with the apps that have the fewest links
// pointing at them so far: what their own category gives them, plus every
// top-up handed out before it. Equally linked apps go to the ids after the
// footer's own first, wrapping round.
//
// Each footer used to choose on its own, by category reach alone. An app alone
// in its category then had reach 0 and went into every topped-up footer, while
// the last app in a tie went into none: Edwell left TrimrPix for iOS in two
// footers (#114), and Whiskerling would have left it in two again. Taking turns
// spreads the top-ups, so every app is in at least minLinks footers wherever
// the registry allows it.
//
// The turns are in id order, never in the order of apps.json, so the result is
// a function of the registry's content alone: re-sorting the file cannot
// rewrite a committed fragment.
function topUps(apps, include, minLinks) {
  const byId = (a, b) => (a.id < b.id ? -1 : 1);
  const listed = apps.filter(a => a.listed !== false && include.includes(a.status));
  const pool = listed.filter(a => a.always !== true);
  const inbound = new Map(pool.map(a => [a.id, categoryReach(pool, a)]));

  const choose = (self, siblings, counts) => {
    const taken = new Set([self.id, ...siblings.map(a => a.id)]);
    const wraps = id => (id > self.id ? 0 : 1);
    const picked = [];
    for (let i = siblings.length; i < minLinks; i++) {
      const next = pool
        .filter(a => !taken.has(a.id))
        .sort((x, y) => counts.get(x.id) - counts.get(y.id) || wraps(x.id) - wraps(y.id) || byId(x, y))[0];
      if (!next) break;
      taken.add(next.id);
      picked.push(next);
      counts.set(next.id, counts.get(next.id) + 1);
    }
    // Shown least-connected first and then by id: the turns decide which apps a
    // footer picks, not the order it lists them in.
    return picked.sort((x, y) => categoryReach(pool, x) - categoryReach(pool, y) || byId(x, y));
  };
  const siblingsOf = self => (self.category
    ? pool.filter(a => a.category === self.category && a.id !== self.id).sort(byId)
    : []);

  const chosen = new Map();
  for (const self of [...listed].sort(byId)) {
    const siblings = siblingsOf(self);
    chosen.set(self.id, siblings.length < minLinks ? choose(self, siblings, inbound) : []);
  }
  return {
    // A site that took no turn (unlisted, or a side project left out) picks
    // from what the turns left, without changing anyone else's footer.
    pick: (self, siblings) => chosen.get(self.id) ?? choose(self, siblings, new Map(inbound)),
  };
}

export function selectLinks(registry, siteId, options = {}) {
  const { minLinks, include } = { ...DEFAULT_OPTIONS, ...options };
  const apps = registry?.apps ?? [];

  const self = apps.find(a => a.id === siteId);
  if (!self) {
    throw new Error(
      `Unknown site "${siteId}". Add it to apps.json, or check the app attribute on <ij-footer>.`
    );
  }

  // Never link to yourself, and never link something marked unlisted.
  const eligible = apps.filter(
    a => a.id !== siteId && a.listed !== false && include.includes(a.status)
  );

  const always = eligible.filter(a => a.always === true);
  const pool = eligible.filter(a => a.always !== true);

  // Sorted by id, not by position in apps.json, so re-sorting the registry
  // cannot rewrite a committed fragment. The always-links are the exception:
  // they are a curated pair and render in the order the registry lists them.
  const byId = (a, b) => (a.id < b.id ? -1 : 1);
  const siblings = self.category
    ? pool.filter(a => a.category === self.category).sort(byId)
    : [];

  const topUp = siblings.length < minLinks
    ? topUps(apps, include, minLinks).pick(self, siblings)
    : [];
  return { self, siblings, topUp, always, links: [...siblings, ...topUp, ...always] };
}
