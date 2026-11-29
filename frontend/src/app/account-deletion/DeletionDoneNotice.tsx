'use client';

import { useEffect, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';

/**
 * "Your account has been deleted", shown when Settings > Delete account sends the browser to /account-deletion?done=1.
 * The query is read in the browser, so the page itself stays static: reading `searchParams` on the server rendered it
 * on every request with `cache-control: private, no-store`.
 */
export default function DeletionDoneNotice() {
    const [done, setDone] = useState(false);
    useEffect(() => {
        setDone(new URLSearchParams(window.location.search).get('done') === '1');
    }, []);
    if (!done) return null;
    return (
        <p role="status" className="flex items-center gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm font-medium text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" /> Your account has been deleted. Thank you for studying with us.
        </p>
    );
}
