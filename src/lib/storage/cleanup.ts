import { CloudinaryStorageProvider } from './cloudinary-provider';
import { StoredAsset } from './storage-provider';

export interface CleanupResult {
  scannedCount: number;
  expiredCount: number;
  deletedCount: number;
  failedCount: number;
  errors: Array<{ assetId: string; error: string }>;
  timestamp: string;
}

export class AssetCleanupService {
  private storageProvider: CloudinaryStorageProvider;

  constructor() {
    this.storageProvider = new CloudinaryStorageProvider();
  }

  /**
   * Idempotent & observable cleanup process to remove expired temporary Cloudinary assets.
   * Never deletes permanent user assets (status: 'active' or 'saved').
   */
  async cleanupExpiredAssets(assets: StoredAsset[]): Promise<CleanupResult> {
    const result: CleanupResult = {
      scannedCount: assets.length,
      expiredCount: 0,
      deletedCount: 0,
      failedCount: 0,
      errors: [],
      timestamp: new Date().toISOString(),
    };

    const now = new Date();

    for (const asset of assets) {
      if (asset.status === 'active' || asset.status === 'saved') {
        // Skip permanent assets
        continue;
      }

      const isExpired = asset.expiresAt && asset.expiresAt < now;
      if (isExpired || asset.status === 'expired' || asset.status === 'deletion_pending') {
        result.expiredCount++;
        try {
          await this.storageProvider.delete(asset.assetId);
          asset.status = 'deleted';
          result.deletedCount++;
        } catch (err: any) {
          result.failedCount++;
          result.errors.push({
            assetId: asset.assetId,
            error: err?.message || 'Failed to delete Cloudinary asset',
          });
        }
      }
    }

    return result;
  }
}
