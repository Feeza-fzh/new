import type { ReactNode } from 'react';
import { AuthFlowProvider } from './_components/auth-flow-context';

export default function AuthPagesLayout({ children }: { readonly children: ReactNode }) {
  return <AuthFlowProvider>{children}</AuthFlowProvider>;
}
