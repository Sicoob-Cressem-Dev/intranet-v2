import type { IconType } from "react-icons";
import type { AdGroup } from "@/src/config/ad-groups";

export interface ScreenMetadata {
  readonly title?: string;
  readonly desc?: string;
  readonly keywords?: readonly string[];
  readonly badge?: string;
  readonly pinned?: boolean;
}

export interface NavigationScreen extends ScreenMetadata {
  readonly title: string;
  readonly href: string;
  readonly group: string;
  readonly section: string;
  readonly icon: IconType;
  readonly allowedGroups: readonly AdGroup[];
}

export interface FrequentPage {
  readonly href: string;
  readonly quantidadeAcessos: number;
}
