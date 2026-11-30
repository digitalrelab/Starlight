import { ImageAdd02Icon } from "@hugeicons-pro/core-stroke-rounded";
import { ChatImageType } from "@starlight/client";
import { IconButton } from "@starlight/ui";
import { useRef } from "react";

const ACCEPTED = ChatImageType.literals.join();

interface Props {
  readonly className: string;
  readonly onAttach: (files: ReadonlyArray<File>) => void;
}

export const AttachImages = ({ className, onAttach }: Props) => {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <input
        ref={input}
        type="file"
        accept={ACCEPTED}
        multiple
        hidden
        onChange={({ currentTarget }) => {
          const files = [...(currentTarget.files ?? [])];
          currentTarget.value = "";
          onAttach(files);
        }}
      />
      <IconButton
        type="button"
        icon={ImageAdd02Icon}
        label="Add images"
        className={className}
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => input.current?.click()}
      />
    </>
  );
};
