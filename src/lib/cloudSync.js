import { requireSupabase } from './supabase';

export async function getCurrentUser() {
  const client = await requireSupabase();
  const { data: { user }, error } = await client.auth.getUser();
  if (error) throw error;
  return user;
}

export async function loadCloudData() {
  const client = await requireSupabase();
  const user = await getCurrentUser();
  if (!user) throw new Error('Sign in to load your cloud data.');
  const [receipts, budgets, goals, recurring, profile, settings] = await Promise.all([
    client.from('receipts').select('*').order('receipt_date', { ascending: false }),
    client.from('budgets').select('*').order('created_at'),
    client.from('savings_goals').select('*').order('created_at'),
    client.from('recurring_expenses').select('*').order('created_at'),
    client.from('profiles').select('*').eq('id', user.id).single(),
    client.from('user_settings').select('*').eq('user_id', user.id).maybeSingle(),
  ]);
  for (const result of [receipts,budgets,goals,recurring,profile,settings]) if (result.error) throw result.error;
  return { user, receipts: receipts.data, budgets: budgets.data, goals: goals.data, recurring: recurring.data, profile: profile.data, settings: settings.data };
}

export async function saveReceipt(receipt) {
  const client = await requireSupabase();
  const user = await getCurrentUser();
  if (!user) throw new Error('Sign in before saving receipts to the cloud.');
  const row = {
    user_id: user.id,
    merchant: receipt.merchant || 'Unknown store',
    receipt_date: receipt.date || null,
    total: Number(receipt.total ?? ((Number(receipt.subtotal)||0)+(Number(receipt.tax)||0)+(Number(receipt.tip)||0))),
    tax: Number(receipt.tax)||0,
    currency: receipt.currency || 'USD',
    category: receipt.category || 'Other',
    notes: receipt.notes || null,
    items: receipt.aiItems || [],
    ocr_data: { confidence: receipt.confidence ?? null },
  };
  const { data, error } = await client.from('receipts').insert(row).select().single();
  if (error) throw error;
  return data;
}

export async function uploadReceiptImage(file) {
  const client = await requireSupabase();
  const user = await getCurrentUser();
  if (!user) throw new Error('Sign in before uploading receipt images.');
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(-100);
  const path = user.id + '/' + crypto.randomUUID() + '-' + safeName;
  const { data, error } = await client.storage.from('receipt-images').upload(path, file, { upsert: false, contentType: file.type });
  if (error) throw error;
  return data.path;
}
