import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { getAuthenticatedSellerShop } from '@/lib/data/shops';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { validateUploadedImageFile } from '@/lib/utils/image-upload';

export async function POST(request: Request) {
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
      { error: error ?? 'Create your shop profile before uploading product images.' },
      { status: 403 }
    );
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
      { error: 'Image file is required.' },
      { status: 400 }
    );
  }

  const validation = await validateUploadedImageFile(file);
  if (!validation.ok) {
    return NextResponse.json({ error: validation.error }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(
      { error: 'Supabase client unavailable.' },
      { status: 500 }
    );
  }

  const objectPath = `${shop.id}/${Date.now()}-${randomUUID()}.${validation.ext}`;

  const { error: uploadError } = await supabase.storage
    .from('product-images')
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
  } = supabase.storage.from('product-images').getPublicUrl(objectPath);

  return NextResponse.json({
    imageUrl: publicUrl,
    imagePath: objectPath,
  });
}
