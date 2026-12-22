// Connection to Supabase. Both values are PUBLIC by design (the "anon" key):
// the data is protected by the password login and by Row Level Security in the database.
// NEVER put the service_role key here.
// While these are empty, the app runs in demo mode with fake data saved only in this browser.
export const CONFIG = {
  SUPABASE_URL: '',
  SUPABASE_ANON_KEY: '',
};
