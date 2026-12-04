import type { IconType } from "react-icons";
import type { AdGroup } from "@/src/config/ad-groups";

export interface MenuItem {
  readonly label: string;
  readonly href: string;
  readonly allowedGroups: readonly AdGroup[];
}

export interface MenuGroup {
  readonly key: string;
  readonly label: string;
  readonly icon: IconType;
  readonly section: string;
  readonly children: readonly MenuItem[];
}

export interface MenuSection {
  readonly label: string;
  readonly groups: readonly MenuGroup[];
}
