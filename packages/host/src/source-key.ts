import type { BigIntStats } from "node:fs";
import { SourceKey } from "@starlight/contracts";

export const sourceKeyOf = ({ dev, ino }: BigIntStats) => SourceKey.make(`${dev}:${ino}`);
