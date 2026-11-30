import { useStore } from "@starlight/store";
import { COLOR_SCHEMES, type ColorScheme, ColorSchemeSwatch, Item, Switch } from "@starlight/ui";
import { createFileRoute } from "@tanstack/react-router";
import {
  CHAT_FONTS,
  CHAT_TEXT_SIZES,
  type ChatFont,
  type ChatTextSize,
  chatFont,
  chatTextSize,
  colorScheme,
  cursor,
  INTERFACE_SIZES,
  type InterfaceSize,
  interfaceSize,
} from "#renderer/features/settings/appearance.ts";
import { ChatPreview } from "#renderer/features/agent/chat-preview.tsx";
import { SettingsPage } from "#renderer/features/settings/settings-page.tsx";
import { SettingsSelect } from "#renderer/features/settings/settings-select.tsx";

const COLOR_SCHEME_LABELS: Record<ColorScheme, string> = {
  system: "System",
  light: "Daylight",
  dark: "Starlight",
};

const INTERFACE_SIZE_LABELS: Record<InterfaceSize, string> = {
  "80": "80%",
  "90": "90%",
  "100": "100%",
  "110": "110%",
  "120": "120%",
  "130": "130%",
  "150": "150%",
  "175": "175%",
  "200": "200%",
};

const CHAT_TEXT_SIZE_LABELS: Record<ChatTextSize, string> = {
  smaller: "Smaller",
  small: "Small",
  default: "Default",
  large: "Large",
  larger: "Larger",
};

const CHAT_FONT_LABELS: Record<ChatFont, string> = {
  sans: "Sans",
  serif: "Serif",
  mono: "Mono",
};

export const Route = createFileRoute("/settings/appearance")({
  component: Appearance,
});

function Appearance() {
  return (
    <SettingsPage title="Appearance">
      <Item.Group title="General">
        <Item.List>
          <Item.Root>
            <Item.Content>
              <Item.Title htmlFor="theme">Theme</Item.Title>
              <Item.Description>Choose light or dark, or match your device</Item.Description>
            </Item.Content>
            <SettingsSelect
              id="theme"
              values={COLOR_SCHEMES}
              labels={COLOR_SCHEME_LABELS}
              swatch={(scheme) => <ColorSchemeSwatch scheme={scheme} />}
              value={useStore(colorScheme)}
              onValueChange={colorScheme.set}
            />
          </Item.Root>
          <Item.Root>
            <Item.Content>
              <Item.Title htmlFor="interface-size">Size</Item.Title>
              <Item.Description>Adjust the size of everything in the app</Item.Description>
            </Item.Content>
            <SettingsSelect
              id="interface-size"
              values={INTERFACE_SIZES}
              labels={INTERFACE_SIZE_LABELS}
              value={useStore(interfaceSize)}
              onValueChange={interfaceSize.set}
            />
          </Item.Root>
          <Item.Root>
            <Item.Content>
              <Item.Title htmlFor="pointer-cursors">Use pointer cursors</Item.Title>
              <Item.Description>
                Show a hand cursor over anything you can click, not just links
              </Item.Description>
            </Item.Content>
            <Switch
              id="pointer-cursors"
              checked={useStore(cursor) === "pointer"}
              onCheckedChange={(checked) => cursor.set(checked ? "pointer" : "default")}
            />
          </Item.Root>
        </Item.List>
      </Item.Group>
      <Item.Group title="Chat">
        <Item.List>
          <Item.Root>
            <Item.Content>
              <Item.Title htmlFor="chat-font">Font</Item.Title>
              <Item.Description>Choose the typeface for messages and the composer</Item.Description>
            </Item.Content>
            <SettingsSelect
              id="chat-font"
              values={CHAT_FONTS}
              labels={CHAT_FONT_LABELS}
              value={useStore(chatFont)}
              onValueChange={chatFont.set}
            />
          </Item.Root>
          <Item.Root>
            <Item.Content>
              <Item.Title htmlFor="chat-text-size">Text size</Item.Title>
              <Item.Description>Adjust the size of messages and the composer</Item.Description>
            </Item.Content>
            <SettingsSelect
              id="chat-text-size"
              values={CHAT_TEXT_SIZES}
              labels={CHAT_TEXT_SIZE_LABELS}
              value={useStore(chatTextSize)}
              onValueChange={chatTextSize.set}
            />
          </Item.Root>
          <ChatPreview />
        </Item.List>
      </Item.Group>
    </SettingsPage>
  );
}
