export function parseFeatures<T extends { features: string }>(
  item: T,
): Omit<T, 'features'> & { features: string[] } {
  return { ...item, features: JSON.parse(item.features) as string[] };
}
