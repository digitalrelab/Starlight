import { Item, Tooltip } from "@starlight/ui";

const LAST_SEGMENT = /[\\/][^\\/]*$/;

export const Location = ({ path }: { readonly path: string }) => {
  const parent = path.replace(LAST_SEGMENT, "") || "/";
  const cut = Math.max(0, parent.search(LAST_SEGMENT));
  return (
    <Tooltip label={path}>
      <Item.Description aria-description={path} className="flex max-w-80">
        <span className="truncate">{parent.slice(0, cut)}</span>
        <span className="shrink-0">{parent.slice(cut)}</span>
      </Item.Description>
    </Tooltip>
  );
};
