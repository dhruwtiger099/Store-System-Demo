import { createMockSupabaseClient, resetDemoDatabase } from './mockSupabase';

/**
 * Demo mode client backed by localStorage (no .env or live Supabase required).
 */
export const supabase = createMockSupabaseClient();
export const supabaseEnabled = true;
export { resetDemoDatabase };
