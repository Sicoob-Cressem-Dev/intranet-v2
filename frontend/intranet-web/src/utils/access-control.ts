import type { AdGroup } from "@/src/config/ad-groups";

export function hasGroup(
  userGroups: readonly string[],
  allowedGroup: AdGroup,
): boolean {
  return userGroups.includes(allowedGroup);
}

export function hasAnyGroup(
  userGroups: readonly string[],
  allowedGroups: readonly AdGroup[],
): boolean {
  return allowedGroups.some((group) =>
    hasGroup(userGroups, group),
  );
}

export function hasAllGroups(
  userGroups: readonly string[],
  allowedGroups: readonly AdGroup[],
): boolean {
  return (
    allowedGroups.length > 0 &&
    allowedGroups.every((group) =>
      hasGroup(userGroups, group),
    )
  );
}