// Supabase Edge Function: fund-transfer
// Deploy with: supabase functions deploy fund-transfer
// Executes atomic, idempotent fund transfers via authenticated user JWT.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Missing Authorization header' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';

    // Bind client to caller's JWT so auth.uid() and RLS apply strictly
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const { fromAccountId, toAccountNumber, amount, description, idempotencyKey } = await req.json();

    if (!fromAccountId || !toAccountNumber || !amount || Number(amount) <= 0) {
      return new Response(
        JSON.stringify({ error: 'Invalid transfer payload. Positive amount and accounts are required.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { data, error } = await supabase.rpc('execute_fund_transfer', {
      p_from_account_id: fromAccountId,
      p_to_account_number: toAccountNumber,
      p_amount: Number(amount),
      p_description: description || 'Online Fund Transfer',
      p_idempotency_key: idempotencyKey || crypto.randomUUID(),
    });

    if (error) {
      return new Response(JSON.stringify({ error: error.message }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    return new Response(JSON.stringify({ success: true, data }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message || 'Internal transfer error' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
