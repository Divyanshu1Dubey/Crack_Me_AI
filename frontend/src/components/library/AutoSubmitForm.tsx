'use client';

import Form from 'next/form';
import type { ReactNode } from 'react';

/** A GET form that re-runs the search as soon as a select or checkbox changes (text fields wait for Enter). */
export default function AutoSubmitForm({ action, className, children }: { action: string; className?: string; children: ReactNode }) {
    return (
        <Form
            action={action}
            className={className}
            onChange={(event) => {
                const target = event.target as HTMLElement;
                const isChoice = target instanceof HTMLSelectElement
                    || (target instanceof HTMLInputElement && (target.type === 'checkbox' || target.type === 'radio'));
                if (isChoice) event.currentTarget.requestSubmit();
            }}
        >
            {children}
        </Form>
    );
}
