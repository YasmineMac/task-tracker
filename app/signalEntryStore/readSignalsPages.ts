const PAGE_LENGTH = 500;

/** The Data API limits response size. Keep reading until all dated rows are available. */
export async function readSignalsPages<Row, ErrorType>(
  read: (from: number, to: number) => PromiseLike<{ data: Row[] | null; error: ErrorType | null }>,
) {
  const rows: Row[] = [];
  for (let from = 0; ; from += PAGE_LENGTH) {
    const { data, error } = await read(from, from + PAGE_LENGTH - 1);
    if (error) return { data: null, error };
    rows.push(...(data ?? []));
    if (!data || data.length < PAGE_LENGTH) return { data: rows, error: null };
  }
}
