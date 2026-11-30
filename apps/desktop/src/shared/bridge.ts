export interface Bridge {
  readonly platform: string;
  readonly pathOf: (file: File) => string;
}
