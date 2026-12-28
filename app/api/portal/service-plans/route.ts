import type { NextRequest } from 'next/server';
import { createSupportHandlers } from '@/lib/supportHandlers';

export const runtime = 'nodejs';
const handlers = createSupportHandlers();

// POST carries a bounded list of linked company IDs. This endpoint only reads.
export function POST(request: NextRequest) {
  return handlers.servicePlans(request);
}
