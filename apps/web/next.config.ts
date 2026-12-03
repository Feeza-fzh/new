import type { NextConfig } from 'next';

// Keep host-neutral. All runtime settings come from environment variables (L-10, A-11).
const config: NextConfig = {
  // No hardcoded origins, domains, or secrets here.
};

export default config;
