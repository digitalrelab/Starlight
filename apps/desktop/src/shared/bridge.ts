export interface Bridge {
  readonly fileManagerName: string;
  readonly pathOf: (file: File) => string;
}
