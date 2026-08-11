import { VercelDeploymentAdapter } from './adapters/vercel';
import { NetlifyDeploymentAdapter } from './adapters/netlify';
import { DeploymentAdapter, DeploymentProvider } from './types';

const adapters: Record<string, DeploymentAdapter> = {
  vercel: new VercelDeploymentAdapter(),
  netlify: new NetlifyDeploymentAdapter(),
};

export function getDeploymentAdapter(provider: DeploymentProvider): DeploymentAdapter {
  const adapter = adapters[provider.toLowerCase()];
  if (!adapter) {
    throw new Error(`Unsupported deployment provider: ${provider}`);
  }
  return adapter;
}
