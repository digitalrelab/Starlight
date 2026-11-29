import { Schema, Struct } from "effect";

export interface PropertyDefinition {
  readonly label: string;
  readonly type: "text" | "number" | "checkbox";
  readonly unit?: "pixels" | "seconds";
}

const DEFINITIONS = {
  "media.width": { label: "Width", type: "number", unit: "pixels" },
  "media.height": { label: "Height", type: "number", unit: "pixels" },
  "media.duration": { label: "Duration", type: "number", unit: "seconds" },
  "pixels.transparent": { label: "Transparent", type: "checkbox" },
  "pixels.monochrome": { label: "Monochrome", type: "checkbox" },
} satisfies Readonly<Record<`${string}.${string}`, PropertyDefinition>>;

export const PropertyKey = Schema.Literals(Struct.keys(DEFINITIONS));
export type PropertyKey = typeof PropertyKey.Type;

export type PropertyGroup = PropertyKey extends `${infer Group}.${string}` ? Group : never;

export const PROPERTY_KEYS = PropertyKey.literals;

export const PROPERTIES: Readonly<Record<PropertyKey, PropertyDefinition>> = DEFINITIONS;

export const groupOf = (key: PropertyKey) => key.slice(0, key.indexOf(".")) as PropertyGroup;

export const PropertyValue = Schema.Union([Schema.Boolean, Schema.Finite, Schema.String]);
export type PropertyValue = typeof PropertyValue.Type;

export const Property = Schema.Struct({ key: PropertyKey, value: PropertyValue });
export type Property = typeof Property.Type;
