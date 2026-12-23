// Customer documents of a motor. They are stored once, in the motor's
// production record at aerostator.com; nginx on emotres.com passes
//   /documents/list?motor=<SKU>  and  /documents/<id>
// to the application's public routes, which know only what an admin has marked.
// Empty = the routes are not live yet, and the pages ask for nothing.

export const DOCUMENTS_API: string =
  process.env.NEXT_PUBLIC_DOCUMENTS_API?.replace(/\/+$/, '') || '';

const KINDS = ['manual', 'declaration', 'datasheet'] as const;

export interface MotorDocument {
  id: string;
  kind: (typeof KINDS)[number];
  title: { en?: string; sl?: string; zh?: string };
  revision: string;
  bytes: number;
}

export const documentHref = (id: string) => `${DOCUMENTS_API}/${encodeURIComponent(id)}`;

/** Only entries we can show and link; anything unexpected is left out. */
export function readDocuments(answer: unknown): MotorDocument[] {
  if (!Array.isArray(answer)) return [];
  return answer.flatMap(d => {
    const id = String(d?.id ?? '');
    if (!/^[A-Za-z0-9_-]+$/.test(id) || !KINDS.includes(d.kind)) return [];
    const title = typeof d.title === 'object' && d.title ? d.title : {};
    return [{ id, kind: d.kind, title, revision: String(d.revision ?? ''), bytes: Number(d.bytes) || 0 }];
  });
}
