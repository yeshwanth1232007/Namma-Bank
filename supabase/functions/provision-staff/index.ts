// Supabase Edge Function: provision-staff
// Privileged server-side endpoint for Admin (creating Employees) and Owner (creating Admins).
// Uses SUPABASE_SERVICE_ROLE_KEY strictly on the server — NEVER in frontend code.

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
      return new Response(JSON.stringify({ error: 'Unauthorized: Missing token' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

    // 1. Verify caller identity via user-scoped client
    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const {
      data: { user },
      error: userErr,
    } = await userClient.auth.getUser();

    if (userErr || !user) {
      return new Response(JSON.stringify({ error: 'Invalid or expired session' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // 2. Initialize privileged service-role client
    const adminClient = createClient(supabaseUrl, serviceRoleKey);

    // 3. Read caller role from server-controlled profiles table
    const { data: callerProfile, error: profileErr } = await adminClient
      .from('profiles')
      .select('id, role')
      .eq('id', user.id)
      .single();

    if (profileErr || !callerProfile) {
      return new Response(JSON.stringify({ error: 'Caller profile not found' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { targetRole, fullName, email, password, department, designation, branchName, region } =
      await req.json();

    if (!['employee', 'admin'].includes(targetRole)) {
      return new Response(JSON.stringify({ error: 'Only employee or admin roles can be provisioned' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // 4. Enforce strict role hierarchy
    if (targetRole === 'employee' && !['admin', 'owner'].includes(callerProfile.role)) {
      return new Response(JSON.stringify({ error: 'Forbidden: Only Admin or Owner may create employees' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    if (targetRole === 'admin' && callerProfile.role !== 'owner') {
      return new Response(JSON.stringify({ error: 'Forbidden: Only the Bank Owner may create administrators' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // 5. Create Auth user + server-controlled profile + role table record
    const { data: createdAuth, error: createErr } = await adminClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName },
    });

    if (createErr || !createdAuth.user) {
      return new Response(JSON.stringify({ error: createErr?.message || 'Failed to create user' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const newUserId = createdAuth.user.id;

    // Override trigger's default 'customer' role with privileged role
    await adminClient.from('profiles').update({ role: targetRole, full_name: fullName }).eq('id', newUserId);

    // Remove auto-created customer row if present
    await adminClient.from('customers').delete().eq('profile_id', newUserId);

    if (targetRole === 'employee') {
      await adminClient.from('employees').insert({
        profile_id: newUserId,
        employee_code: `EMP-${Math.floor(1000 + Math.random() * 9000)}`,
        department: department || 'Retail Banking Operations',
        designation: designation || 'Banking Officer',
        branch_name: branchName || 'Bengaluru Flagship Branch',
        hired_by: callerProfile.id,
      });
    } else {
      await adminClient.from('administrators').insert({
        profile_id: newUserId,
        admin_code: `ADM-${Math.floor(100 + Math.random() * 900)}`,
        clearance_level: 'admin',
        assigned_region: region || 'Regional Operations',
        appointed_by: callerProfile.id,
      });
    }

    await adminClient.from('audit_logs').insert({
      actor_id: callerProfile.id,
      actor_role: callerProfile.role,
      action: `PROVISION_${targetRole.toUpperCase()}`,
      target_table: targetRole === 'employee' ? 'employees' : 'administrators',
      target_id: newUserId,
      details: { email, full_name: fullName },
    });

    return new Response(JSON.stringify({ success: true, userId: newUserId, role: targetRole }), {
      status: 201,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message || 'Provisioning failed' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
