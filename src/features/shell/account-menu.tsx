"use client";

import { FlaskConical, LogOut, Monitor, Moon, Sun, UserRound } from "lucide-react";
import type { ReactNode } from "react";
import { Menu, MenuChoice, MenuItem, MenuLabel, MenuSeparator } from "@/components/ui/menu";
import { useSignOut } from "@/features/auth/use-auth-step";
import { useDemo } from "@/hooks/use-demo";
import { usePreferences } from "@/state/preferences";
import { useShell } from "@/state/shell";

interface AccountMenuProps {
  align?: "start" | "end";
  /** Adds what the top bar has no room for on phones. */
  extended?: boolean;
  /** The button that opens it. */
  children: ReactNode;
}

export function AccountMenu({ align, extended, children }: AccountMenuProps) {
  const open = useShell((state) => state.open);
  const signOut = useSignOut("signed_out");
  const demo = useDemo();
  return (
    <Menu trigger={children} align={align}>
      <MenuItem icon={UserRound} onSelect={() => open("profile")}>
        Profile and access
      </MenuItem>
      {extended && (
        <>
          {demo && (
            <MenuItem icon={FlaskConical} onSelect={() => open("demo")}>
              Demonstration controls
            </MenuItem>
          )}
          <MenuSeparator />
          <MenuLabel>Theme</MenuLabel>
          <ThemeChoice />
        </>
      )}
      <MenuSeparator />
      <MenuItem icon={LogOut} onSelect={() => signOut.mutate()}>
        Sign out
      </MenuItem>
    </Menu>
  );
}

export const THEME_ICONS = { dark: Moon, light: Sun, system: Monitor };

export function ThemeChoice() {
  const { theme, update } = usePreferences();
  return (
    <MenuChoice
      value={theme}
      onValueChange={(next) => update({ theme: next })}
      options={[
        { value: "dark", label: "Dark", icon: THEME_ICONS.dark },
        { value: "light", label: "Light", icon: THEME_ICONS.light },
        { value: "system", label: "Same as this device", icon: THEME_ICONS.system },
      ]}
    />
  );
}
