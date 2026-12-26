// One SKU, two venues. Each instance represents one in-memory run.
export const item = '팝업 한정 아크릴 키링 (합성 데이터)';

export function createInventory() {
  const stock = { seoul: 1, busan: 2 };
  const accepted = new Map();
  const snapshot = () => ({ item, venues: { ...stock } });

  function submit(kind, data) {
    const invalid = { status: 400, body: { error: 'invalid request' } };
    const conflict = { status: 409, body: { error: 'conflict' } };
    if (!['sales', 'receipts'].includes(kind) || !data || typeof data !== 'object') return invalid;
    const { id, venue, quantity } = data;
    if (typeof id !== 'string' || !id.trim() || !['seoul', 'busan'].includes(venue)) return invalid;
    const sale = kind === 'sales';
    const fields = sale ? ['id', 'venue'] : ['id', 'venue', 'quantity', 'item'];
    if (Object.keys(data).some(key => !fields.includes(key))) return invalid;
    if (!sale && (data.item !== item || !Number.isSafeInteger(quantity) || quantity < 1)) return invalid;

    const key = kind + '/' + id;
    const delta = sale ? -1 : quantity;
    // Resolve retries before checking current availability.
    const previous = accepted.get(key);
    if (previous) {
      if (previous.venue !== venue || previous.delta !== delta) return conflict;
      return { status: 200, body: { replayed: true } };
    }
    const next = stock[venue] + delta;
    if (next < 0 || !Number.isSafeInteger(next)) return conflict;
    stock[venue] = next;
    accepted.set(key, { venue, delta });
    return { status: 200, body: { replayed: false } };
  }
  return { snapshot, submit };
}
