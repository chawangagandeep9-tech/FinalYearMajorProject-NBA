'use client';

import { AppShell } from '@/components/app-shell';
import { TenantsContent } from './tenants-content';

export default function TenantsPage() {
  return (
    <AppShell>
      <TenantsContent />
    </AppShell>
  );
}
