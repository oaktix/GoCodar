import { DeploymentAdapter, DeploymentConfig, DeploymentStatus, DeploymentProvider } from '../types';

export class NetlifyDeploymentAdapter implements DeploymentAdapter {
  provider: DeploymentProvider = 'netlify';

  async triggerDeployment(config: DeploymentConfig, gitRef = 'main'): Promise<DeploymentStatus> {
    const url = `https://api.netlify.com/api/v1/sites/${config.projectId}/builds`;
    
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        clear_cache: false,
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      return {
        id: 'failed-trigger',
        provider: this.provider,
        state: 'error',
        errorMessage: `Netlify API error (${res.status}): ${errText}`,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
    }

    const data = await res.json();
    return {
      id: data.id || data.deploy_id,
      provider: this.provider,
      state: 'building',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  }

  async getStatus(config: DeploymentConfig, deploymentId: string): Promise<DeploymentStatus> {
    const url = `https://api.netlify.com/api/v1/deploys/${deploymentId}`;
    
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
        errorMessage: `Netlify API error (${res.status})`,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
    }

    const data = await res.json();
    return {
      id: data.id,
      provider: this.provider,
      state: this.mapState(data.state),
      url: data.ssl_url || data.url,
      buildLogUrl: data.admin_url ? `${data.admin_url}/deploys/${data.id}` : undefined,
      errorMessage: data.error_message,
      createdAt: new Date(data.created_at || Date.now()).toISOString(),
      updatedAt: new Date(data.updated_at || Date.now()).toISOString(),
    };
  }

  async rollback(config: DeploymentConfig, deploymentId: string): Promise<DeploymentStatus> {
    // Netlify publish deploy endpoint
    const url = `https://api.netlify.com/api/v1/sites/${config.projectId}/deploys/${deploymentId}/restore`;
    
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.token}`,
      },
    });

    if (!res.ok) {
      const errText = await res.text();
      return {
        id: deploymentId,
        provider: this.provider,
        state: 'error',
        errorMessage: `Netlify restore error (${res.status}): ${errText}`,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
    }

    return this.getStatus(config, deploymentId);
  }

  private mapState(netlifyState: string): DeploymentStatus['state'] {
    switch (netlifyState) {
      case 'enqueued': return 'queued';
      case 'building': return 'building';
      case 'uploading': return 'deploying';
      case 'ready': return 'ready';
      case 'error': return 'error';
      default: return 'building';
    }
  }
}
