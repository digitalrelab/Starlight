interface Span {
  readonly from: number;
  readonly to: number;
}

export interface LinkGroup<Link extends Span> extends Span {
  readonly links: ReadonlyArray<Link>;
}

export type GroupLinks = <Link extends Span>(
  links: ReadonlyArray<Link>,
  slice: (from: number, to: number) => string,
) => ReadonlyArray<LinkGroup<Link>>;
