// Public client settings. The publishable key is designed to be public: every row is protected by
// Row Level Security (supabase/migrations/0001_deenora.sql). Never put a secret or service key here.
export const SUPABASE_URL = 'https://wwqtrigcapeqqmyeyzln.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_prdA23UT_NPD2sfXTybCEg_l0o6yD4i';
// Public half of the notification key pair; the private half belongs only in the Supabase function settings.
// Empty = the sender is not deployed, and reminders work only while DEENORA is open.
export const PUSH_KEY = 'BCHFC4nS5KbxBgS7SN-CJONEU5XE7dg5a3DMcID54nIHUI2vuzIwiEjgWY7WKSrymDpEpgelLc6eLkwda9msVOI';
