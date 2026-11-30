import { syntaxTree } from "@codemirror/language";
import type { EditorState } from "@codemirror/state";
import { type EditorView, ViewPlugin } from "@codemirror/view";
import type { SyntaxNode } from "@lezer/common";
import { autolinkUrl, destinationOf, linkPartsOf } from "@starlight/markdown-syntax";
import { codeUrlOf } from "./code-urls.ts";
import { definedDestination } from "./definitions.ts";
import { isOnEmbedControls } from "./embeds/index.ts";
import { hostedLinkAt, linkFollowers, selectedLinkOf } from "./hosted-links.ts";
import { isOnMentionGroup } from "./mentions.ts";

const FOLLOWING = "data-following-links";
const MAC = navigator.platform.startsWith("Mac");

const modified = (event: MouseEvent | KeyboardEvent) => (MAC ? event.metaKey : event.ctrlKey);

const linkUrl = (state: EditorState, link: SyntaxNode) => {
  const parts = linkPartsOf(link);
  const destination = parts && (parts.destination ?? definedDestination(state, parts.reference));
  return destination && destinationOf(state.sliceDoc(destination.from, destination.to));
};

const destinationAt = (state: EditorState, pos: number, side: -1 | 1) => {
  let innerUrl: string | undefined;
  for (let node: SyntaxNode | null = syntaxTree(state).resolve(pos, side); node; node = node.parent) {
    switch (node.name) {
      case "Link":
      case "Image": {
        const url = linkUrl(state, node);
        if (url !== undefined) return url;
        break;
      }
      case "Autolink":
        return autolinkUrl(state.sliceDoc(node.from + 1, node.to - 1));
      case "InlineCode":
        innerUrl = codeUrlOf(state, node);
        break;
      case "URL": {
        const url = state.sliceDoc(node.from, node.to);
        if (node.parent?.name === "LinkReference") return destinationOf(url);
        innerUrl = autolinkUrl(url);
      }
    }
  }
  return innerUrl;
};

const pointedDestination = (view: EditorView, { target, clientX: x, clientY: y }: MouseEvent) => {
  if (isOnEmbedControls(target) || isOnMentionGroup(target)) return undefined;
  const hosted = hostedLinkAt(view.state, target);
  if (hosted) return hosted.url;
  const hit = view.posAndSideAtCoords({ x, y });
  const caret = hit && view.coordsAtPos(hit.pos, hit.assoc);
  if (!hit || !caret) return undefined;
  const beside = hit.assoc === 1 ? x >= caret.left : x <= caret.right;
  return beside ? destinationAt(view.state, hit.pos, hit.assoc) : undefined;
};

const followed = (view: EditorView, event: MouseEvent) =>
  event.button === 0 && modified(event) ? pointedDestination(view, event) : undefined;

const focusedDestination = (view: EditorView, { target }: KeyboardEvent) =>
  (hostedLinkAt(view.state, target) ?? selectedLinkOf(view))?.url;

export const followingLinks = (follow: (url: string) => void) => [
  linkFollowers.of(follow),
  ViewPlugin.define((view) => {
    const reveal = (event: KeyboardEvent) => view.dom.toggleAttribute(FOLLOWING, modified(event));
    const conceal = () => view.dom.removeAttribute(FOLLOWING);
    const press = (event: MouseEvent) => {
      if (followed(view, event) !== undefined) event.preventDefault();
    };
    const open = (event: Event, url: string | undefined, repeated = false) => {
      if (url === undefined) return;
      event.preventDefault();
      if (!repeated) follow(url);
    };
    const click = (event: MouseEvent) => open(event, followed(view, event));
    const keydown = (event: KeyboardEvent) => {
      if (event.key === "Enter" && modified(event))
        open(event, focusedDestination(view, event), event.repeat);
    };
    view.contentDOM.addEventListener("mousedown", press, true);
    view.contentDOM.addEventListener("click", click, true);
    view.contentDOM.addEventListener("keydown", keydown, true);
    window.addEventListener("keydown", reveal);
    window.addEventListener("keyup", reveal);
    window.addEventListener("blur", conceal);
    return {
      destroy: () => {
        view.contentDOM.removeEventListener("mousedown", press, true);
        view.contentDOM.removeEventListener("click", click, true);
        view.contentDOM.removeEventListener("keydown", keydown, true);
        window.removeEventListener("keydown", reveal);
        window.removeEventListener("keyup", reveal);
        window.removeEventListener("blur", conceal);
      },
    };
  }),
];
