import { rmSync } from "node:fs";

// Next copies public/ into every static export. Only snakkespil.dk hosts the feed.
const { APP_BUILD, APP_VARIANT, SITE_LOCALE = "da" } = process.env;
if (APP_BUILD === "1" || APP_VARIANT === "voksen" || SITE_LOCALE !== "da") {
  rmSync("out/content/v1", { recursive: true, force: true });
}
