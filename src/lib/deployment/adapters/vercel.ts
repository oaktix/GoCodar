import { DeploymentAdapter, DeploymentConfig, DeploymentStatus, DeploymentProvider } from '../types';

export class VercelDeploymentAdapter implements DeploymentAdapter {
  provider: DeploymentProvider = 'vercel';

  /**
   * V1 Boundary Rule:
   * Direct platform deployment to Vercel is disabled in V1.
   * The platform pushes verified code to GitHub, where the user's connected GitHub->Vercel setup triggers deployment.
   */
  async triggerDeployment(config: DeploymentConfig, gitRef = 'main'): Promise<DeploymentStatus> {
    const enableDirectVercelDeploy = process.env.ENABLE_DIRECT_VERCEL_DEPLOYMENT === 'true';

    if (!enableDirectVercelDeploy) {
      return {
        id: `v1_github_push_${Date.now()}`,
        provider: this.provider,
        state: 'ready',
        errorMessage: undefined,
        url: undefined,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
    }

    const url = `https://api.vercel.com/v13/deployments${config.teamId ? `?teamId=${config.teamId}` : ''}`;
    
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: config.projectId,
        gitSource: {
          type: 'github',
          ref: gitRef,
        },
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      return {
        id: 'failed-trigger',
        provider: this.provider,
        state: 'error',
        errorMessage: `Vercel API error (${res.status}): ${errText}`,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
    }

    const data = await res.json();
    return {
      id: data.id,
      provider: this.provider,
      state: this.mapState(data.status),
      url: data.url ? `https://${data.url}` : undefined,
      createdAt: new Date(data.createdAt || Date.now()).toISOString(),
      updatedAt: new Date().toISOString(),
    };
  }


  async getStatus(config: DeploymentConfig, deploymentId: string): Promise<DeploymentStatus> {
    const url = `https://api.vercel.com/v13/deployments/${deploymentId}${config.teamId ? `?teamId=${config.teamId}` : ''}`;
    
    const res = await fetch(url, {
      headers: {
        Authorization: `Bearer ${config.token}`,
      },
    });

    if (!res.ok) {
      return {
        id: deploymentId,
        provider: this.provider,
        state: 'error',
        errorMessage: `Vercel API error (${res.status})`,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
    }

    const data = await res.json();
    return {
      id: data.id,
      provider: this.provider,
      state: this.mapState(data.status || data.readyState),
      url: data.url ? `https://${data.url}` : undefined,
      createdAt: new Date(data.createdAt || Date.now()).toISOString(),
      updatedAt: new Date().toISOString(),
    };
  }

  async rollback(config: DeploymentConfig, deploymentId: string): Promise<DeploymentStatus> {
    // Vercel deployment alias assignment for rollback
    const url = `https://api.vercel.com/v2/deployments/${deploymentId}/aliases${config.teamId ? `?teamId=${config.teamId}` : ''}`;
    
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        alias: `${config.projectId}.vercel.app`,
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      return {
        id: deploymentId,
        provider: this.provider,
        state: 'error',
        errorMessage: `Rollback failed (${res.status}): ${errText}`,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
    }

    return this.getStatus(config, deploymentId);
  }

  private mapState(vercelStatus: string): DeploymentStatus['state'] {
    switch (vercelStatus) {
      case 'QUEUED': return 'queued';
      case 'BUILDING': return 'building';
      case 'INITIALIZING': return 'building';
      case 'READY': return 'ready';
      case 'ERROR': return 'error';
      case 'CANCELED': return 'canceled';
      default: return 'building';
    }
  }
}
