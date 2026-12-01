export interface Bridge {
  readonly fileManager: string;
  readonly pathOf: (file: File) => string;
}
