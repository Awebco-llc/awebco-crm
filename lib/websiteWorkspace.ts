export const WEBSITE_LAUNCH = 'S13: Launch';

export const WEBSITE_STEPS = [
  'S1: Onboarding',
  'S2: Strategy Meeting',
  'S3: Plan & Proposal',
  'S4: Proposal Signing',
  'S5: Deposit Payment',
  'S6: Content Collection',
  'S7: Website Design',
  'S8: Design Proofing',
  'S9: Website Development',
  'S10: Development Proofing',
  'S11: Final Payment',
  'S12: Launch Checklist',
  WEBSITE_LAUNCH,
];

export const WEBSITE_STATUSES = [...WEBSITE_STEPS, 'ON HOLD', 'Cancelled'];

// Match the old workflow by meaning because the PDF renumbers existing steps.
const legacyWebsiteSteps = new Map([
  ['S7: Content Collection', 'S6: Content Collection'],
  ['S8: Design', 'S7: Website Design'],
  ['S9: Design Proofing', 'S8: Design Proofing'],
  ['S10: Development', 'S9: Website Development'],
  ['S11: Development Proofing', 'S10: Development Proofing'],
  ['S12: Final Payment', 'S11: Final Payment'],
  ['S13: Launch Checklist', 'S12: Launch Checklist'],
  ['S14: Launched', WEBSITE_LAUNCH],
  ['Launched', WEBSITE_LAUNCH],
]);

export function websiteStatus(status: string) {
  return legacyWebsiteSteps.get(status) ?? status;
}

export function websiteStepClasses(status: string) {
  const step = WEBSITE_STEPS.indexOf(websiteStatus(status)) + 1;
  if (!step) return '';
  if (step <= 6) return 'bg-[#ECFDF3] text-[#10B981]';
  if (step <= 8) return 'bg-[#E3F2FD] text-[#1976D2]';
  if (step <= 10) return 'bg-[#F3E8FF] text-[#9333EA]';
  return 'bg-[#FFEBEB] text-[#D32F2F]';
}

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

  if ([WEBSITE_LAUNCH, 'Done', 'Closed'].includes(websiteStatus(status))) {
    return groups.find(group => group.id === 'group-completed' || /clos|complet|done/i.test(group.name || ''))?.id ?? 'group-completed';
  }
  if (status === 'Needs Invoiced' || status === 'Running') return undefined;
  return groups.find(group => group.id === 'group-active' || /activ|setup/i.test(group.name || ''))?.id ?? 'group-active';
}
