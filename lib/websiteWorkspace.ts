export const WEBSITE_CANCELLED_GROUP = { id: 'group-websites-cancelled', name: 'Cancelled' };

export const WEBSITE_GROUPS = [
  { id: 'group-active', name: 'Active' },
  { id: 'group-completed', name: 'Completed / Launched' },
  WEBSITE_CANCELLED_GROUP,
];

type WorkspaceGroup = { id: string; name?: string; companyId?: string };

export function findWebsiteCancelledGroup(groups: WorkspaceGroup[]) {
  return groups.find(group => !group.companyId && group.name?.trim().toLowerCase() === 'cancelled')
    ?? groups.find(group => group.id === WEBSITE_CANCELLED_GROUP.id);
}

export function websiteCancelledGroupId(groups: WorkspaceGroup[]) {
  return findWebsiteCancelledGroup(groups)?.id ?? WEBSITE_CANCELLED_GROUP.id;
}

export function websiteCancellationGroupForStatus(status: string, currentGroupId: string | undefined, previousStatus: string | undefined, groups: WorkspaceGroup[]) {
  const cancelledGroupId = websiteCancelledGroupId(groups);
  if (status === 'Cancelled') return cancelledGroupId;

  if (previousStatus !== 'Cancelled' && currentGroupId !== cancelledGroupId && currentGroupId !== WEBSITE_CANCELLED_GROUP.id) return undefined;

  if (['S14: Launched', 'Launched', 'Done', 'Closed'].includes(status)) {
    return groups.find(group => group.id === 'group-completed' || /clos|complet|done/i.test(group.name || ''))?.id ?? 'group-completed';
  }
  if (status === 'Needs Invoiced' || status === 'Running') return undefined;
  return groups.find(group => group.id === 'group-active' || /activ|setup/i.test(group.name || ''))?.id ?? 'group-active';
}
