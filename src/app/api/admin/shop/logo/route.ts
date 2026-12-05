import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { getSupabasePublicEnv } from '@/lib/supabase/env';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { validateUploadedImageFile } from '@/lib/utils/image-upload';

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
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: 'Expected multipart/form-data payload.' },
      { status: 400 }
    );
  }

  const file = formData.get('file');
  if (!(file instanceof File)) {
    return NextResponse.json(
      { error: 'Logo image file is required.' },
      { status: 400 }
    );
  }

  const validation = await validateUploadedImageFile(file);
  if (!validation.ok) {
    return NextResponse.json({ error: validation.error }, { status: 400 });
  }

  const objectPath = `${user.id}/${Date.now()}-${randomUUID()}.${validation.ext}`;

  const { error: uploadError } = await supabase.storage
    .from('shop-logos')
    .upload(objectPath, validation.bytes, {
      contentType: validation.mimeType,
      upsert: false,
    });

  if (uploadError) {
    return NextResponse.json(
      { error: uploadError.message },
      { status: 500 }
    );
  }

  const {
    data: { publicUrl },
  } = supabase.storage.from('shop-logos').getPublicUrl(objectPath);

  return NextResponse.json({
    logoUrl: publicUrl,
    logoPath: objectPath,
  });
}
