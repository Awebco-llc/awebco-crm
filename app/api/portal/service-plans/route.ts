import { createSupportHandlers } from '@/lib/supportHandlers';

export const runtime = 'nodejs';
// POST carries a bounded list of linked company IDs. This endpoint only reads.
export const POST = createSupportHandlers().servicePlans;
