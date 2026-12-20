import { supabase, requireSupabase } from './supabase';

/** Registration uses email/password; username is a public profile handle, not an auth identifier. */
export async function register({ email, password, username, displayName }) {
  const client = await requireSupabase();
  const { data, error } = await client.auth.signUp({
    email: email.trim(),
    password,
    options: { data: { display_name: displayName?.trim() || '', username: username?.trim() || '' } },
  });
  if (error) throw error;
  if (data.user && data.session) {
    const { error: profileError } = await client.from('profiles').update({
      username: username?.trim() || null,
      display_name: displayName?.trim() || null,
    }).eq('id', data.user.id);
    if (profileError) throw profileError;
  }
  return data;
}

export async function signIn({ email, password }) {
  const client = await requireSupabase();
  const { data, error } = await client.auth.signInWithPassword({ email: email.trim(), password });
  if (error) throw error;
  return data;
}

export async function signOut() {
  const client = await requireSupabase();
  const { error } = await client.auth.signOut();
  if (error) throw error;
}

export async function sendPasswordReset(email, redirectTo = window.location.origin) {
  const client = await requireSupabase();
  const { error } = await client.auth.resetPasswordForEmail(email.trim(), { redirectTo });
  if (error) throw error;
}

export async function updatePassword(password) {
  const client = await requireSupabase();
  const { error } = await client.auth.updateUser({ password });
  if (error) throw error;
}

export function onAuthStateChange(callback) {
  if (!supabase) return { data: { subscription: { unsubscribe() {} } } };
  return supabase.auth.onAuthStateChange(callback);
}
