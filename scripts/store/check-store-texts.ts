// Checks the store texts under store/ against the App Store and Google Play limits and the product rules.
// Run: node scripts/store/check-store-texts.ts   (exit 1 on any problem)
import { APP_LOCALES } from "../../src/locales/appLocales.ts";
import { checkStoreTexts } from "./storeTexts.ts";

const root = new URL("../../", import.meta.url).pathname;
const errors = checkStoreTexts(root, APP_LOCALES);
if (errors.length) {
  console.error(errors.join("\n"));
  console.error(`\n${errors.length} problem(s) in store/`);
  process.exit(1);
}
console.log(`store texts ok: ${APP_LOCALES.length} languages, App Store and Google Play`);
