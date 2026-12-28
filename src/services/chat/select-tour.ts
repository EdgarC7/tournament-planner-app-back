export function selectTour<T extends { startDate: string; endDate: string }>(
  candidates: T[],
  count: number,
): T[] {
  // Choosing the earliest finish first leaves the most room for the remaining events.
  const ordered = [...candidates].sort((a, b) =>
    a.endDate.localeCompare(b.endDate) || a.startDate.localeCompare(b.startDate),
  );
  const tour: T[] = [];
  for (const event of ordered) {
    const previous = tour.at(-1);
    if (previous && event.startDate <= previous.endDate) continue;
    tour.push(event);
    if (tour.length === count) break;
  }
  return tour;
}