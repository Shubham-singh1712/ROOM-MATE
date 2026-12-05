import { randomBytes } from 'node:crypto';
import { NextResponse } from 'next/server';
import { mapShopRow } from '@/lib/data/mappers';
import { getAuthenticatedSellerShop } from '@/lib/data/shops';
import type { Database } from '@/lib/supabase/database.types';
import { getSupabasePublicEnv } from '@/lib/supabase/env';
import { createSupabaseServerClient } from '@/lib/supabase/server';

interface CreateShopBody {
  name?: string;
  description?: string | null;
  contactPhone?: string | null;
  address?: string | null;
  openingHours?: string;
  logoUrl?: string | null;
  logoPath?: string | null;
}

interface UpdateShopBody extends CreateShopBody {
  isOpen?: boolean;
  isActive?: boolean;
  announcement?: string | null;
}

function generateShopSlug(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  const suffix = randomBytes(3).toString('hex');
  return `${base || 'shop'}-${suffix}`;
}

export async function POST(request: Request) {
  const { isConfigured } = getSupabasePublicEnv();
  if (!isConfigured) {
    return NextResponse.json(
      { error: 'Supabase is not configured yet.' },
      { status: 503 }
    );
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(
      { error: 'Supabase server client unavailable.' },
      { status: 500 }
    );
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  }

  let body: CreateShopBody;
  try {
    body = (await request.json()) as CreateShopBody;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const name = body.name?.trim() ?? '';
  if (name.length < 2 || name.length > 80) {
    return NextResponse.json(
      { error: 'Shop name is required (2–80 characters).' },
      { status: 400 }
    );
  }

  const { data: existingShop } = await supabase
    .from('shops')
    .select('id')
    .eq('owner_id', user.id)
    .maybeSingle();

  if (existingShop) {
    return NextResponse.json(
      { error: 'You already have a shop registered for this account.' },
      { status: 409 }
    );
  }

  const address = body.address?.trim() || 'Campus Hostel';
  const description = body.description?.trim() || null;
  const contactPhone = body.contactPhone?.trim() || null;
  const openingHours = body.openingHours?.trim() || '9:00 PM – 3:00 AM';
  const logoUrl = body.logoUrl?.trim() || null;
  const logoPath =
    body.logoPath && body.logoPath.startsWith(`${user.id}/`)
      ? body.logoPath.trim()
      : null;

  const { data, error: insertError } = await supabase
    .from('shops')
    .insert({
      owner_id: user.id,
      name,
      slug: generateShopSlug(name),
      description,
      logo_url: logoUrl,
      logo_path: logoPath,
      contact_phone: contactPhone,
      address,
      hostel_name: name,
      location_label: address,
      opening_hours: openingHours,
      is_active: true,
      is_open: true,
    })
    .select('*')
    .single();

  if (insertError || !data) {
    const status = insertError?.code === '23505' ? 409 : 500;
    return NextResponse.json(
      { error: insertError?.message ?? 'Failed to create shop.' },
      { status }
    );
  }

  return NextResponse.json({ shop: mapShopRow(data) }, { status: 201 });
}

export async function PATCH(request: Request) {
  const { user, shop, source, error } = await getAuthenticatedSellerShop();

  if (source === 'sample') {
    return NextResponse.json(
      { error: 'Supabase is not configured yet.' },
      { status: 503 }
    );
  }

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  }

  if (!shop) {
    return NextResponse.json(
      { error: error ?? 'No seller shop found for this account.' },
      { status: 403 }
    );
  }

  let body: UpdateShopBody;
  try {
    body = (await request.json()) as UpdateShopBody;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const updatePayload: Database['public']['Tables']['shops']['Update'] = {};

  if (typeof body.name === 'string') {
    const trimmed = body.name.trim();
    if (trimmed.length < 2 || trimmed.length > 80) {
      return NextResponse.json(
        { error: 'Shop name must be between 2 and 80 characters.' },
        { status: 400 }
      );
    }
    updatePayload.name = trimmed;
    updatePayload.hostel_name = trimmed;
  }

  if (body.description !== undefined) {
    updatePayload.description = body.description
      ? body.description.trim()
      : null;
  }

  if (body.contactPhone !== undefined) {
    updatePayload.contact_phone = body.contactPhone
      ? body.contactPhone.trim()
      : null;
  }

  if (body.address !== undefined) {
    const trimmedAddress = body.address ? body.address.trim() : null;
    updatePayload.address = trimmedAddress;
    if (trimmedAddress) {
      updatePayload.location_label = trimmedAddress;
    }
  }

  if (body.logoUrl !== undefined) {
    updatePayload.logo_url = body.logoUrl ? body.logoUrl.trim() : null;
  }

  if (body.logoPath !== undefined) {
    if (body.logoPath === null) {
      updatePayload.logo_path = null;
    } else if (body.logoPath.startsWith(`${user.id}/`)) {
      updatePayload.logo_path = body.logoPath.trim();
    }
  }

  if (typeof body.isOpen === 'boolean') {
    updatePayload.is_open = body.isOpen;
  }

  if (typeof body.isActive === 'boolean') {
    updatePayload.is_active = body.isActive;
  }

  if (body.announcement !== undefined) {
    updatePayload.announcement = body.announcement
      ? body.announcement.trim()
      : null;
  }

  if (typeof body.openingHours === 'string' && body.openingHours.trim()) {
    updatePayload.opening_hours = body.openingHours.trim();
  }

  if (Object.keys(updatePayload).length === 0) {
    return NextResponse.json(
      { error: 'No valid fields provided for update.' },
      { status: 400 }
    );
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(
      { error: 'Supabase server client unavailable.' },
      { status: 500 }
    );
  }

  const { data, error: updateError } = await supabase
    .from('shops')
    .update(updatePayload)
    .eq('id', shop.id)
    .eq('owner_id', user.id)
    .select('*')
    .single();

  if (updateError || !data) {
    return NextResponse.json(
      { error: updateError?.message ?? 'Failed to update shop.' },
      { status: 500 }
    );
  }

  // Clean up old logo from Storage if replaced or removed
  if (
    body.logoPath !== undefined &&
    shop.logoPath &&
    shop.logoPath !== data.logo_path &&
    shop.logoPath.startsWith(`${user.id}/`)
  ) {
    await supabase.storage.from('shop-logos').remove([shop.logoPath]);
  }

  return NextResponse.json({ shop: mapShopRow(data) });
}
