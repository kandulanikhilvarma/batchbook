export function documentTerms(company) {
  return [...new Set([...company.kw, ...company.tags.flatMap((t) => t.toLowerCase().match(/[a-z0-9+#]{2,}/g) ?? [])])];
}

// Shared rare terms count most. An inverted index avoids comparing every pair.
export function findSimilar(companies, count = 6) {
  const docs = companies.map(documentTerms);
  const postings = new Map();
  docs.forEach((list, i) => list.forEach((t) => postings.get(t)?.push(i) ?? postings.set(t, [i])));
  const weights = new Map([...postings].map(([t, list]) => [t, Math.log(companies.length / list.length) ** 2]));
  const scores = new Float64Array(companies.length);
  return new Map(companies.map((company, i) => {
    const touched = [];
    for (const term of docs[i]) {
      const list = postings.get(term);
      if (list.length > 900) continue;
      const weight = weights.get(term);
      for (const j of list) {
        if (scores[j] === 0) touched.push(j);
        scores[j] += weight;
      }
    }
    const best = [];
    for (const j of touched) {
      const score = scores[j] / Math.sqrt(docs[j].length + 4) + (companies[j].industry === company.industry ? 1 : 0);
      scores[j] = 0;
      if (j === i || (best.length === count && score <= best[count - 1][1])) continue;
      let at = best.length;
      while (at > 0 && best[at - 1][1] < score) at--;
      best.splice(at, 0, [j, score]);
      if (best.length > count) best.pop();
    }
    return [company.slug, best.map(([j, score]) => ({ company: companies[j], score }))];
  }));
}
