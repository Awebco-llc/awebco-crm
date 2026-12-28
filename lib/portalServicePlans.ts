import type { Firestore } from 'firebase-admin/firestore';
import { z } from 'zod';
import { supportId } from './supportPolicy';

const fields = ['web', 'seo', 'll', 'ppc', 'smm', 'sma', 'em', 'dp', 'support'] as const;
const request = z.object({
  companyIds: z.array(z.string().refine(supportId)).min(1).max(100),
}).strict();

// Only the current switches. A missing legacy field is unknown, never a cancellation.
// Company updatedAt can reflect unrelated edits and is not a subscription date.
export async function readServicePlans(db: Firestore, input: unknown) {
  const { companyIds } = request.parse(input);
  const companies = db.collection('companies');
  const records = await db.getAll(
    ...Array.from(new Set(companyIds), id => companies.doc(id)),
    { fieldMask: [...fields, 'status'] },
  );
  return {
    version: 1,
    companies: records.filter(record => record.exists).map(record => {
      const data = record.data()!;
      return {
        id: record.id,
        cancelled: typeof data.status === 'string' && data.status === 'Cancelled',
        services: Object.fromEntries(fields.map(key => [
          key, typeof data[key] === 'boolean' ? data[key] : null,
        ])),
      };
    }),
  };
}
