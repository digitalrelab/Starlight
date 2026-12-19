export interface Bridge {
  readonly fileManagerName: string;
  readonly windowControlsSide: "left" | "right";
  readonly pathOf: (file: File) => string;
}
