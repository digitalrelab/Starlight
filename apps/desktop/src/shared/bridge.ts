export interface Bridge {
  readonly fileManagerName: string;
  readonly windowControls: "left" | "right";
  readonly pathOf: (file: File) => string;
}
