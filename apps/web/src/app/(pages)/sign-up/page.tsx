import { redirect } from 'next/navigation';
import { getCurrentWebUser } from '@/server/auth/web-page-session';
import { resolveSafeNextPath } from '../_components/next-path';
import { SignUpForm } from '../_components/sign-up-form';

export default async function SignUpPage({
  searchParams,
}: {
  readonly searchParams: Promise<{ next?: string }>;
}) {
  const params = await searchParams;
  const user = await getCurrentWebUser();
  if (user) {
    redirect(resolveSafeNextPath(params.next, '/device'));
  }

  return <SignUpForm nextPath={params.next} />;
}
