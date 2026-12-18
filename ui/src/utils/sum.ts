export const sumBy = <TItem>(items: TItem[], read: (item: TItem) => number) =>
  items.reduce((total, item) => total + read(item), 0);
