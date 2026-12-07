import {
  Archive,
  BookOpen,
  Bookmark,
  FileText,
  Folder,
  LayoutDashboard,
  Network,
  Search,
  Settings,
  Tag,
  Trash2,
  UserRound,
  type LucideIcon,
} from "lucide-react";

export type NavItem = {
  title: string;
  href: string;
  icon: LucideIcon;
  /** One-line purpose, used for page headers. */
  description: string;
};

export type NavGroup = {
  label: string;
  items: NavItem[];
};

export const primaryNav: NavGroup[] = [
  {
    label: "Workspace",
    items: [
      {
        title: "Dashboard",
        href: "/dashboard",
        icon: LayoutDashboard,
        description: "An overview of what you have been thinking about.",
      },
      {
        title: "Notes",
        href: "/notes",
        icon: FileText,
        description: "Everything you have written, captured and saved.",
      },
      {
        title: "Journal",
        href: "/journal",
        icon: BookOpen,
        description: "One page a day for reflections and plans.",
      },
      {
        title: "Bookmarks",
        href: "/bookmarks",
        icon: Bookmark,
        description: "Websites and articles worth coming back to.",
      },
      {
        title: "Graph",
        href: "/graph",
        icon: Network,
        description: "See how your notes connect to each other.",
      },
    ],
  },
  {
    label: "Organize",
    items: [
      {
        title: "Collections",
        href: "/collections",
        icon: Folder,
        description: "Group related notes into collections.",
      },
      {
        title: "Tags",
        href: "/tags",
        icon: Tag,
        description: "Label notes so they are easy to find later.",
      },
    ],
  },
];

export const secondaryNav: NavItem[] = [
  {
    title: "Archive",
    href: "/archive",
    icon: Archive,
    description: "Notes you have put away but still want to keep.",
  },
  {
    title: "Trash",
    href: "/trash",
    icon: Trash2,
    description: "Deleted items. Restore them or remove them for good.",
  },
  {
    title: "Settings",
    href: "/settings",
    icon: Settings,
    description: "Manage your preferences.",
  },
];

/** Pages reached from the header, the command palette or shortcuts. */
export const utilityNav: NavItem[] = [
  {
    title: "Search",
    href: "/search",
    icon: Search,
    description: "Find anything you have written, saved or archived.",
  },
];

/** Account pages reached from the user menu rather than the sidebar. */
export const accountNav: NavItem[] = [
  {
    title: "Profile",
    href: "/profile",
    icon: UserRound,
    description: "How you appear in Second Brain.",
  },
];

export const allNavItems: NavItem[] = [
  ...primaryNav.flatMap((group) => group.items),
  ...secondaryNav,
  ...utilityNav,
  ...accountNav,
];

/** True when `pathname` is the item's route or one of its sub-routes. */
export function isNavItemActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function findNavItem(pathname: string): NavItem | undefined {
  return allNavItems.find((item) => isNavItemActive(pathname, item.href));
}

export function getNavItem(href: string): NavItem {
  const item = allNavItems.find((candidate) => candidate.href === href);
  if (!item) throw new Error(`No navigation item registered for ${href}`);
  return item;
}
