type Tx = { query: <T = any>(sql: string, p?: any[]) => Promise<{ rows: T[] }> };

/** Pays the prizes once the final is decided. Replaced by the real implementation in Task 9; until then the tournament simply finishes. */
export async function payPrizes(_tx: Tx, _tid: string): Promise<void> { /* Task 9 */ }
