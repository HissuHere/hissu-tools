// Ranks installed apps for the launcher. apps: [{id, name, keywords}]
export function rank(apps, query, limit = 8) {
    const q = query.trim().toLowerCase();
    if (!q)
        return [];
    const words = q.split(/\s+/);
    const scored = [];
    for (const app of apps) {
        const name = app.name.toLowerCase();
        const extra = (app.keywords ?? '').toLowerCase();
        let score = 0;
        if (name === q)
            score = 100;
        else if (name.startsWith(q))
            score = 80;
        else if (name.split(/[\s-]+/).some(w => w.startsWith(q)))
            score = 60;
        else if (words.every(w => name.includes(w)))
            score = 40;
        else if (words.every(w => extra.includes(w)))
            score = 20;
        if (score)
            scored.push({app, score: score - Math.min(name.length, 19) / 20});
    }
    return scored.sort((a, b) => b.score - a.score).slice(0, limit).map(s => s.app);
}
