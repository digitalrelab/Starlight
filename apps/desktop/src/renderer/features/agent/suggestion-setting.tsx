import { Item, Switch } from "@starlight/ui";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";

export const SuggestionSetting = () => {
  const { queries, mutations } = useStarlight();
  const { data: enabled } = useSuspenseQuery(queries.messageSuggestionsEnabled());
  const { mutate: setEnabled } = useMutation({
    ...mutations.setMessageSuggestionsEnabled(),
    meta: { failure: "Couldn’t change message suggestions" },
  });
  return (
    <Item.Root>
      <Item.Content>
        <Item.Title htmlFor="suggestions">Suggest next message</Item.Title>
        <Item.Description>
          Show what you might say next, and press Tab to use it. Claude Code only, with a little extra usage.
        </Item.Description>
      </Item.Content>
      <Switch id="suggestions" checked={enabled} onCheckedChange={(next) => setEnabled(next)} />
    </Item.Root>
  );
};
