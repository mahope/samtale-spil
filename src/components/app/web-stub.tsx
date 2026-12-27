/**
 * Stands in for the app shell's components (AppList, AppScreen, AppShelves) in the websites' build
 * (next.config.ts), so components with both a site and an app variant do not send the app's half to
 * website visitors. Rendering one of them on a website is a mistake: it fails the export, or throws in the
 * browser if the component first shows up there.
 */
function appOnly(): never {
  throw new Error("the app shell's components exist in the apps only");
}

export const AppList = appOnly;
export const AppRow = appOnly;
export const AppSection = appOnly;
export const AppSegmented = appOnly;
export const AppSwitch = appOnly;
export const AppScreen = appOnly;
export const AppShelves = appOnly;
