export async function retrieve(api, demo, meeting, query, k) {
  const response = await api(demo ? 'guest/search' : 'search', {
    ...(demo ? { transcript: meeting.text } : { meeting_id: meeting.id }),
    query,
    k,
  });
  return { ...response, meeting };
}

// Keep original line numbers even when the model sees a shorter passage.
// Split the public budget equally across meetings, prioritizing matched turns.
export async function answerFromMatches(api, groups, question) {
  const rows = [];
  for (const { meeting, results } of groups) {
    const source = meeting.text.split(/\r\n?|\n/);
    let left = Math.floor(3000 / groups.length);
    const entries = new Map();
    for (const r of results) {
      if (r.score <= 0) continue;
      const turns = r.parent_window.split('\n');
      for (const index of turns
        .map((_, i) => i)
        .sort((a, b) => Math.abs(a - r.offset) - Math.abs(b - r.offset))) {
        const start = r.lines[index];
        if (!start) continue;
        let rest = turns[index];
        for (let n = start; n <= source.length && rest; n++) {
          const text = source[n - 1].trim();
          if (!text) continue;
          if (!rest.startsWith(text) && !text.includes(rest)) break;
          rest = rest.slice(text.length).trim();
          if (entries.has(n) || entries.size >= Math.floor(100 / groups.length))
            continue;
          const prefix = groups.length > 1 ? '[' + meeting.title + '] ' : '';
          const passage =
            prefix + text.slice(0, Math.max(0, left - prefix.length - 1));
          if (
            passage.length <= prefix.length ||
            (passage.length < prefix.length + text.length && entries.size)
          )
            continue;
          entries.set(n, { meeting, line: n, passage });
          left -= passage.length + 1;
        }
      }
    }
    rows.push(...[...entries.values()].sort((a, b) => a.line - b.line));
  }
  if (
    !rows.length ||
    (groups.length > 1 &&
      !groups.every((g) => rows.some((x) => x.meeting.id === g.meeting.id)))
  )
    throw Error(
      'No matching passage in each meeting. Try a more specific search.',
    );
  const data = await api('guest/minutes', {
    transcript: rows.map((r) => r.passage).join('\n'),
    question,
  });
  return {
    ...data,
    items: data.items.flatMap((item) => {
      const row = rows[item.line - 1];
      if (!row) return [];
      const prefix = '[' + row.meeting.title + '] ';
      const quote =
        groups.length > 1 && item.quote.startsWith(prefix)
          ? item.quote.slice(prefix.length)
          : item.quote;
      if (
        !quote.trim() ||
        !row.meeting.text.split(/\r\n?|\n/)[row.line - 1].includes(quote)
      )
        return [];
      return [{ ...item, quote, line: row.line, meeting: row.meeting }];
    }),
  };
}
