interface Span {
  readonly from: number;
  readonly to: number;
}

interface MentionGroup<Mention extends Span> extends Span {
  readonly links: ReadonlyArray<Mention>;
}

const SMALLEST_GROUP = 4;
const SPACES = /^ +$/;

const ungrouped = <Mention extends Span>(mention: Mention): MentionGroup<Mention> => ({
  from: mention.from,
  to: mention.to,
  links: [mention],
});

export const groupMentions = <Mention extends Span>(
  mentions: ReadonlyArray<Mention>,
  slice: (from: number, to: number) => string,
): ReadonlyArray<MentionGroup<Mention>> => {
  const runs: Array<{ from: number; to: number; links: Array<Mention> }> = [];
  for (const mention of mentions) {
    const run = runs.at(-1);
    if (run && SPACES.test(slice(run.to, mention.from))) {
      run.links.push(mention);
      run.to = mention.to;
    } else runs.push({ from: mention.from, to: mention.to, links: [mention] });
  }
  return runs.flatMap((run) => (run.links.length < SMALLEST_GROUP ? run.links.map(ungrouped) : [run]));
};
