/** Kept apart from the store, so the server can use it without loading any state code. */
export const PREFERENCES_KEY = "rexal-preferences";

/**
 * Applies the saved look before the first paint, so a light-theme user never
 * sees a dark flash. It runs before any other code, hence the plain script.
 * Without saved preferences it does nothing, and the defaults on <html> stay.
 */
export const preferencesScript = `try{var p=JSON.parse(localStorage.getItem("${PREFERENCES_KEY}")).state,d=document.documentElement.dataset;d.theme=p.theme==="system"?(matchMedia("(prefers-color-scheme: light)").matches?"light":"dark"):p.theme;d.density=p.density}catch(e){}`;
