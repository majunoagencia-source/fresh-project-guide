import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = "https://yrmkfhqfkprlddynihpf.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InlybWtmaHFma3BybGRkeW5paHBmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzMzNjEwMDgsImV4cCI6MjA4ODkzNzAwOH0.F0Z-wfQKMVZkemHYubIy4gQ6A--LodwB_Dd7XgVvcYU";

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    storage: localStorage,
    persistSession: true,
    autoRefreshToken: true,
  }
});