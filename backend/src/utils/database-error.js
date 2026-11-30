export function toDatabaseError(error, table) {
  const missingTable = error?.code === 'PGRST205' || error?.code === '42P01';
  const mapped = new Error(
    missingTable
      ? `Supabase table "${table}" is missing. Run backend/supabase/schema.sql in the Supabase SQL Editor.`
      : 'The Supabase database request failed.',
  );
  mapped.status = 503;
  mapped.publicMessage = mapped.message;
  mapped.code = error?.code;
  mapped.cause = error;
  return mapped;
}
