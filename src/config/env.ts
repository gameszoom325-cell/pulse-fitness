const url = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim() ?? '';
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? '';

export const ENV = {
  SUPABASE_URL: url,
  SUPABASE_ANON_KEY: anonKey,
  IS_SUPABASE_CONFIGURED:
    url.length > 0 &&
    anonKey.length > 0 &&
    !url.includes('your-project-ref') &&
    !anonKey.includes('your-public-anon-key'),
};
