interface Span {
  readonly from: number;
  readonly to: number;
}

export interface LinkGroup<Link extends Span> extends Span {
  readonly links: ReadonlyArray<Link>;
}

const SMALLEST_GROUP = 4;
const SPACES = /^ +$/;

export const ungrouped = <Link extends Span>(link: Link): LinkGroup<Link> => ({
  from: link.from,
  to: link.to,
  links: [link],
});

export const groupLinks = <Link extends Span>(
  links: ReadonlyArray<Link>,
  slice: (from: number, to: number) => string,
): ReadonlyArray<LinkGroup<Link>> => {
  const runs: Array<{ from: number; to: number; links: Array<Link> }> = [];
  for (const link of links) {
    const run = runs.at(-1);
    if (run && SPACES.test(slice(run.to, link.from))) {
      run.links.push(link);
      run.to = link.to;
    } else runs.push({ from: link.from, to: link.to, links: [link] });
  }
  return runs.flatMap((run) => (run.links.length < SMALLEST_GROUP ? run.links.map(ungrouped) : [run]));
};
