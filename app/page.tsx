import { AppShell } from '@/components/app-shell';
import { DashboardContent } from '@/app/dashboard/dashboard-content';

export default function Home() {
  return (
    <AppShell allowPublicPreview>
      <DashboardContent previewMode />
    </AppShell>
  );
}
