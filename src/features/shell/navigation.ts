import {
  Activity,
  AppWindow,
  Bell,
  ChartColumn,
  FileText,
  HeartPulse,
  History,
  LayoutDashboard,
  ListChecks,
  MonitorSmartphone,
  Network,
  Plug,
  Radar,
  ScrollText,
  Settings,
  ShieldAlert,
  UsersRound,
  Workflow,
  type LucideIcon,
} from "lucide-react";
import type { Route } from "next";

export interface NavItem {
  path: Route;
  title: string;
  icon: LucideIcon;
}

/** Every page of the console, in the order of the sidebar. */
export const NAVIGATION: { group: string; items: NavItem[] }[] = [
  {
    group: "Overview",
    items: [
      { path: "/dashboard", title: "Security Dashboard", icon: LayoutDashboard },
      { path: "/activity", title: "Live Activity", icon: Activity },
    ],
  },
  {
    group: "Threat Management",
    items: [
      { path: "/incidents", title: "Security Incidents", icon: ShieldAlert },
      { path: "/detection", title: "Threat Detection", icon: Radar },
      { path: "/investigations", title: "Investigation History", icon: History },
    ],
  },
  {
    group: "Applications",
    items: [
      { path: "/applications", title: "Connected Applications", icon: AppWindow },
      { path: "/health", title: "Application Health", icon: HeartPulse },
      { path: "/integrations", title: "Integrations", icon: Plug },
    ],
  },
  {
    group: "Protection",
    items: [
      { path: "/sessions", title: "Session Management", icon: MonitorSmartphone },
      { path: "/network", title: "IP and Network Controls", icon: Network },
      { path: "/rules", title: "Security Rules", icon: ListChecks },
      { path: "/responses", title: "Automated Responses", icon: Workflow },
    ],
  },
  {
    group: "Intelligence",
    items: [
      { path: "/analytics", title: "Security Analytics", icon: ChartColumn },
      { path: "/audit", title: "Audit Logs", icon: ScrollText },
      { path: "/reports", title: "Reports", icon: FileText },
    ],
  },
  {
    group: "Administration",
    items: [
      { path: "/notifications", title: "Notifications", icon: Bell },
      { path: "/team", title: "Team and Permissions", icon: UsersRound },
      { path: "/settings", title: "Settings", icon: Settings },
    ],
  },
];

/** Whether a page, or one below it, is open. */
export const isOpen = (path: string, pathname: string) => pathname === path || pathname.startsWith(`${path}/`);

export function locate(pathname: string): { group: string; item: NavItem } | undefined {
  for (const { group, items } of NAVIGATION) {
    const item = items.find(({ path }) => isOpen(path, pathname));
    if (item) return { group, item };
  }
  return undefined;
}
