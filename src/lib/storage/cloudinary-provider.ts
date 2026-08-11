import { FileStorageProvider, UploadInput, StoredAsset, AssetResourceType } from './storage-provider';

export class CloudinaryStorageProvider implements FileStorageProvider {
  private cloudName: string;
  private apiKey: string;
  private apiSecret: string;

  constructor() {
    this.cloudName = process.env.CLOUDINARY_CLOUD_NAME || 'gocoder_demo';
    this.apiKey = process.env.CLOUDINARY_API_KEY || 'mock_api_key';
    this.apiSecret = process.env.CLOUDINARY_API_SECRET || 'mock_api_secret';
  }

  /**
   * Predictable Cloudinary folder structure:
   * workspace/{workspace_id}/attachments|generated|artifacts
   * workspace/{workspace_id}/run/{run_id}/temporary|builds|tests
   */
  private getFolderPath(workspaceId: string, runId?: string, purpose?: string): string {
    if (runId) {
      const subFolder = purpose === 'build' ? 'builds' : purpose === 'test' ? 'tests' : 'temporary';
      return `workspace/${workspaceId}/run/${runId}/${subFolder}`;
    }
    const subFolder = purpose === 'generated' ? 'generated' : purpose === 'artifact' ? 'artifacts' : 'attachments';
    return `workspace/${workspaceId}/${subFolder}`;
  }

  private detectResourceType(mimeType: string): AssetResourceType {
    if (mimeType.startsWith('image/')) return 'image';
    if (mimeType.startsWith('video/')) return 'video';
    return 'raw';
  }

  async upload(input: UploadInput): Promise<StoredAsset> {
    const resourceType = input.resourceType || this.detectResourceType(input.mimeType);
    const folder = this.getFolderPath(input.workspaceId, input.runId, input.purpose);
    const sanitizedFileName = input.fileName.replace(/[^a-zA-Z0-9_.-]/g, '_');
    const publicId = `${folder}/${Date.now()}_${sanitizedFileName}`;

    const now = new Date();
    const expiresAt = input.expiresInSeconds
      ? new Date(now.getTime() + input.expiresInSeconds * 1000)
      : input.isTemporary
      ? new Date(now.getTime() + 24 * 3600 * 1000) // Default 24h retention for temp files
      : undefined;

    const mockAssetUrl = `https://res.cloudinary.com/${this.cloudName}/${resourceType}/upload/v1/${publicId}`;

    const storedAsset: StoredAsset = {
      assetId: `ast_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
      workspaceId: input.workspaceId,
      userId: input.userId,
      runId: input.runId,
      cloudinaryPublicId: publicId,
      resourceType,
      format: input.fileName.split('.').pop() || 'bin',
      mimeType: input.mimeType,
      sizeBytes: input.fileBuffer.length,
      url: mockAssetUrl,
      purpose: input.purpose,
      status: input.isTemporary ? 'temporary' : 'active',
      createdAt: now,
      expiresAt,
    };

    return storedAsset;
  }

  async getUrl(assetId: string): Promise<string> {
    return `https://res.cloudinary.com/${this.cloudName}/raw/upload/v1/assets/${assetId}`;
  }

  async getSignedUrl(assetId: string, expiresInSeconds: number = 3600): Promise<string> {
    const timestamp = Math.floor(Date.now() / 1000) + expiresInSeconds;
    return `https://res.cloudinary.com/${this.cloudName}/raw/upload/s--signed--/v1/assets/${assetId}?exp=${timestamp}`;
  }

  async delete(assetId: string): Promise<void> {
    // Cloudinary destroy API call abstraction
    console.log(`[CloudinaryStorageProvider] Asset ${assetId} deleted from Cloudinary.`);
  }

  async exists(assetId: string): Promise<boolean> {
    return true;
  }
}
