import { useStore } from "@starlight/store";
import { COLOR_SCHEMES } from "@starlight/ui";
import { useEffect, useLayoutEffect } from "react";
import { Channel } from "#shared/channels.ts";
import { titlebarHeight, type ZoomStep } from "#shared/zoom.ts";
import { onMainMessage } from "#renderer/lib/main-messages.ts";
import { defineStored, oneOf } from "#renderer/lib/storage.ts";

export const colorScheme = defineStored("color-scheme", oneOf(COLOR_SCHEMES), "system");

export const cursor = defineStored("cursor", oneOf(["default", "pointer"]), "default");

export const INTERFACE_SIZES = ["80", "90", "100", "110", "120", "130", "150", "175", "200"] as const;
export type InterfaceSize = (typeof INTERFACE_SIZES)[number];

const DEFAULT_INTERFACE_SIZE: InterfaceSize = "100";

const NAMED_INTERFACE_SIZES = new Map<string, InterfaceSize>([
  ["smaller", "80"],
  ["small", "90"],
  ["large", "110"],
  ["larger", "120"],
]);

const interfaceSizes = oneOf(INTERFACE_SIZES);

export const interfaceSize = defineStored(
  "interface-size",
  { ...interfaceSizes, decode: (raw) => NAMED_INTERFACE_SIZES.get(raw) ?? interfaceSizes.decode(raw) },
  DEFAULT_INTERFACE_SIZE,
);

export const CHAT_FONTS = ["sans", "serif", "mono"] as const;
export type ChatFont = (typeof CHAT_FONTS)[number];

export const chatFont = defineStored("chat-font", oneOf(CHAT_FONTS), "sans");

export const CHAT_TEXT_SIZES = ["smaller", "small", "default", "large", "larger"] as const;
export type ChatTextSize = (typeof CHAT_TEXT_SIZES)[number];

export const chatTextSize = defineStored("chat-text-size", oneOf(CHAT_TEXT_SIZES), "default");

const stepped = (size: InterfaceSize, step: ZoomStep) => {
  if (step === "reset") return DEFAULT_INTERFACE_SIZE;
  return INTERFACE_SIZES[INTERFACE_SIZES.indexOf(size) + (step === "in" ? 1 : -1)] ?? size;
};

export const useInterfaceZoom = () => {
  const factor = Number(useStore(interfaceSize)) / 100;
  useLayoutEffect(() => {
    const { style } = document.documentElement;
    style.setProperty("--interface-zoom", String(factor));
    style.setProperty("--titlebar-height", `${titlebarHeight(factor) / factor}px`);
    window.postMessage({ type: Channel.zoom, factor }, "*");
  }, [factor]);

  useEffect(
    () =>
      onMainMessage(Channel.zoomStep, (event) =>
        interfaceSize.set(stepped(interfaceSize.get(), event.data.step)),
      ),
    [],
  );
};

export const useNativeColorScheme = () => {
  const scheme = useStore(colorScheme);
  useLayoutEffect(() => {
    window.postMessage({ type: Channel.colorScheme, scheme }, "*");
  }, [scheme]);
};

export const useChatAppearance = () => {
  const font = useStore(chatFont);
  const textSize = useStore(chatTextSize);
  useLayoutEffect(() => {
    Object.assign(document.documentElement.dataset, { chatFont: font, chatTextSize: textSize });
  }, [font, textSize]);
};
