export function parseId(raw: string | undefined): number | null {
  const id = parseInt(raw ?? '', 10);
  return isNaN(id) ? null : id;
}
