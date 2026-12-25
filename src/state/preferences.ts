import { create } from "zustand";
import { persist } from "zustand/middleware";
import { PREFERENCES_KEY } from "./preferences-script";

export type ThemePreference = "dark" | "light" | "system";
export type Density = "comfortable" | "compact";

interface Preferences {
  theme: ThemePreference;
  density: Density;
  sidebarCollapsed: boolean;
}

interface PreferencesStore extends Preferences {
  update: (change: Partial<Preferences>) => void;
}

/** How the console looks on this device. Holds no security data. */
export const usePreferences = create<PreferencesStore>()(
  persist(
    (set) => ({
      theme: "dark",
      density: "comfortable",
      sidebarCollapsed: false,
      update: (change) => set(change),
    }),
    {
      name: PREFERENCES_KEY,
      partialize: ({ theme, density, sidebarCollapsed }) => ({ theme, density, sidebarCollapsed }),
    },
  ),
);

/** Keeps the page in step with later changes, including the system theme. Returns a stop function. */
export function followPreferences(): () => void {
  const systemLight = window.matchMedia("(prefers-color-scheme: light)");
  const apply = () => {
    const { theme, density } = usePreferences.getState();
    const { dataset } = document.documentElement;
    dataset.theme = theme === "system" ? (systemLight.matches ? "light" : "dark") : theme;
    dataset.density = density;
  };
  apply();
  const unsubscribe = usePreferences.subscribe(apply);
  systemLight.addEventListener("change", apply);
  return () => {
    unsubscribe();
    systemLight.removeEventListener("change", apply);
  };
}
