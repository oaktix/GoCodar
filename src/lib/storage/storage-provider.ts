export type AssetResourceType = 'image' | 'video' | 'raw';

export type AssetPurpose = 'attachment' | 'generated' | 'artifact' | 'build' | 'test' | 'temporary';

export type AssetStatus = 'temporary' | 'active' | 'saved' | 'expired' | 'deletion_pending' | 'deleted';

export interface UploadInput {
  workspaceId: string;
  userId: string;
  runId?: string;
  fileBuffer: Buffer;
  fileName: string;
  mimeType: string;
  resourceType?: AssetResourceType;
  purpose: AssetPurpose;
  isTemporary?: boolean;
  expiresInSeconds?: number;
}

export interface StoredAsset {
  assetId: string;
  workspaceId: string;
  userId: string;
  runId?: string;
  cloudinaryPublicId: string;
  resourceType: AssetResourceType;
  format: string;
  mimeType: string;
  sizeBytes: number;
  url: string;
  purpose: AssetPurpose;
  status: AssetStatus;
  createdAt: Date;
  expiresAt?: Date;
}

export interface FileStorageProvider {
  upload(input: UploadInput): Promise<StoredAsset>;
  getUrl(assetId: string): Promise<string>;
  getSignedUrl(assetId: string, expiresInSeconds?: number): Promise<string>;
  delete(assetId: string): Promise<void>;
  exists(assetId: string): Promise<boolean>;
}
