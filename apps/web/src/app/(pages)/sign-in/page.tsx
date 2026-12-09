import { redirect } from 'next/navigation';
import { getCurrentWebUser } from '@/server/auth/web-page-session';
import { resolveSafeNextPath } from '../_components/next-path';
import { SignInForm } from '../_components/sign-in-form';

export default async function SignInPage({
  searchParams,
}: {
  readonly searchParams: Promise<{ next?: string; resetToken?: string; registered?: string }>;
}) {
  const params = await searchParams;
  const user = await getCurrentWebUser();
  if (user && !params.resetToken) {
    redirect(resolveSafeNextPath(params.next, '/device'));
  }

  return (
    <SignInForm
      nextPath={params.next}
      initialResetToken={params.resetToken}
      justRegistered={params.registered === '1'}
    />
  );
}
