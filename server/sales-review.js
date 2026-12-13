const actions = ['confirm_budget', 'confirm_location', 'confirm_capacity', 'verify_contact', 'review_requirements'];

async function rpc(name, body) {
  const url = process.env.AKBS_SUPABASE_URL || process.env.SUPABASE_URL || 'https://ldffgetuzoeupuhoaubn.supabase.co';
  const key = process.env.AKBS_SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_KzdI4K0qLXgi3MhA5GXPhg_6f5vB8By';
  const response = await fetch(`${url}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: { apikey: key, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(7000),
  });
  if (!response.ok) throw new Error(`Sales review RPC failed (HTTP ${response.status})`);
  return response.status === 204 ? null : response.json();
}

export async function getSalesReviewStatus() {
  const token = process.env.AKBS_SALES_REVIEW_TOKEN;
  return token ? rpc('akbs_sales_review_status', { p_token: token }) : null;
}

export async function setSalesReviewMode(enabled) {
  const token = process.env.AKBS_SALES_REVIEW_TOKEN;
  if (!token) throw new Error('Sales review is not configured.');
  await rpc('akbs_sales_review_set_mode', { p_token: token, p_enabled: enabled });
}

/** @param {string} [leadId] @param {string} [reference] @returns {Promise<boolean>} */
export async function runSalesReview(leadId, reference) {
  const token = process.env.AKBS_SALES_REVIEW_TOKEN;
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!token || !key) return false;
  const job = await rpc('akbs_sales_review_claim', { p_token: token, p_lead_id: leadId ?? null, p_reference: reference ?? null });
  if (!job) return false;
  const { id, lease, hasLocation, hasCapacity, hasBudget, hasContact } = job;
  const facts = { hasLocation, hasCapacity, hasBudget, hasContact };
  const preferred = process.env.AKBS_SALES_REVIEW_MODEL || 'gemini-3.5-flash-lite';
  for (const model of new Set([preferred, 'gemini-3.1-flash-lite'])) {
    if (!/^gemini-[a-zA-Z0-9.-]+$/.test(model)) continue;
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST',
      headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: `Choose the next internal sales step for a poultry inquiry. Verify contact first if missing. Otherwise prioritize missing project details. Use review_requirements when all facts are present. Facts: ${JSON.stringify(facts)}` }] }],
        generationConfig: { responseMimeType: 'text/x.enum', responseSchema: { type: 'STRING', enum: actions }, maxOutputTokens: 256, thinkingConfig: { thinkingLevel: 'low' } },
      }),
      signal: AbortSignal.timeout(18000),
    }).catch(() => null);
    if (!response?.ok) continue;
    const result = await response.json().catch(() => null);
    const action = result?.candidates?.[0]?.content?.parts?.find((part) => !part.thought && part.text)?.text?.trim();
    if (!actions.includes(action)) continue;
    return rpc('akbs_sales_review_finish', { p_token: token, p_lead_id: id, p_lease: lease, p_action: action, p_model: model });
  }
  await rpc('akbs_sales_review_release', { p_token: token, p_lead_id: id, p_lease: lease }).catch(() => {});
  throw new Error('Gemini sales review unavailable. The job remains queued.');
}
