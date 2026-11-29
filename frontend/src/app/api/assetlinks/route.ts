import { NextResponse } from 'next/server';
import { assetLinks } from '@/lib/assetLinks';

// /.well-known/assetlinks.json (next.config.ts rewrite): read the ANDROID_* variables on every request, so setting
// them on the host takes effect without a rebuild (lib/assetLinks.ts).
export const dynamic = 'force-dynamic';

export function GET() {
    return NextResponse.json(
        assetLinks(process.env.ANDROID_APP_PACKAGE, process.env.ANDROID_APP_SHA256_FINGERPRINTS),
        { headers: { 'Cache-Control': 'public, max-age=300' } },
    );
}
