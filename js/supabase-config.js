// Supabase Configuration
const SUPABASE_URL = 'https://frkwjltjxcjentfsdknt.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_ubTEpazDAMINhcEY8Gyccw_3kMntU5P';

// Initialize Supabase Client
const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);