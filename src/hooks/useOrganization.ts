import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabaseClient';

export interface OrgDetails {
  id: string; name: string; address: string | null; city: string | null; contact_phone: string | null;
  upi_id: string | null; upi_payee_name: string | null;
}

/** The hospital's own details (name, address, UPI ID), readable by its staff and patients. */
export function useOrganization(orgId: string | null | undefined) {
  const [org, setOrg] = useState<OrgDetails | null>(null);
  const load = useCallback(async () => {
    if (!orgId) return;
    const { data } = await supabase.from('organizations').select('*').eq('id', orgId).maybeSingle();
    setOrg((data as OrgDetails | null) ?? null);
  }, [orgId]);
  useEffect(() => { queueMicrotask(() => { void load(); }); }, [load]);
  return { org, reload: load };
}
