import { redirect } from 'next/navigation';
import { getCurrentWebUser } from '@/server/auth/web-page-session';
import { DeviceApprovalPanel } from '../_components/device-approval-panel';

export default async function DevicePage({
  searchParams,
}: {
  readonly searchParams: Promise<{ code?: string }>;
}) {
  const params = await searchParams;
  const rawCode = (params.code ?? '').trim().toUpperCase();
  const user = await getCurrentWebUser();

  if (!user) {
    const nextTarget = rawCode ? `/device?code=${encodeURIComponent(rawCode)}` : '/device';
    redirect(`/sign-in?next=${encodeURIComponent(nextTarget)}`);
  }

  return <DeviceApprovalPanel userEmail={user.email} initialCode={rawCode} />;
}
