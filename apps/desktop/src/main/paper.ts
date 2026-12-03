import { app } from "electron";

const LETTER_REGIONS = new Set(["US", "CA", "MX", "PH", "CL", "CO", "VE", "GT", "PR"]);

export const paperSize = () => (LETTER_REGIONS.has(app.getLocaleCountryCode()) ? "Letter" : "A4");
