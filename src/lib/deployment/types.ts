export type DeploymentProvider = 'vercel' | 'netlify' | 'custom';

export type DeploymentStatusState = 
  | 'queued' 
  | 'building' 
  | 'deploying' 
  | 'ready' 
  | 'error' 
  | 'canceled';

export interface DeploymentStatus {
  id: string;
  provider: DeploymentProvider;
  state: DeploymentStatusState;
  url?: string;
  buildLogUrl?: string;
  errorMessage?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DeploymentConfig {
  provider: DeploymentProvider;
  token: string; // Encrypted BYOK token for Vercel/Netlify API
  projectId: string;
  teamId?: string;
  autoDeploy?: boolean; // PRD § 37: Safe mode vs Automatic mode
}

export interface DeploymentAdapter {
  provider: DeploymentProvider;
  triggerDeployment(config: DeploymentConfig, gitRef?: string): Promise<DeploymentStatus>;
  getStatus(config: DeploymentConfig, deploymentId: string): Promise<DeploymentStatus>;
  rollback(config: DeploymentConfig, deploymentId: string): Promise<DeploymentStatus>;
}
