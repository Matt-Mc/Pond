const CLEANUP_TABLES = new Set(['posts', 'post_reactions', 'post_comments']);

async function deleteOwnedRows(config, token, table, filters, fetchImpl = fetch) {
  if (!CLEANUP_TABLES.has(table)) throw new Error('Cleanup table is not allowed.');
  if (!token) throw new Error('Cleanup requires the owning account token.');
  if (!filters || typeof filters !== 'object' || !/^eq\..+$/.test(filters.user_id || '') || Object.keys(filters).length < 2) {
    throw new Error('Cleanup requires an owner filter and a specific row filter.');
  }

  const query = new URLSearchParams({ ...filters, select: 'id' });
  const response = await fetchImpl(`${config.supabaseUrl}/rest/v1/${table}?${query}`, {
    method: 'DELETE',
    headers: {
      apikey: config.anonKey,
      authorization: `Bearer ${token}`,
      prefer: 'return=minimal',
    },
  });
  if (![200, 204].includes(response.status)) throw new Error('An isolated test row could not be cleaned up.');
}

module.exports = { deleteOwnedRows };
