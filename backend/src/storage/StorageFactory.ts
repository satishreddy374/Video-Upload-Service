import { StorageDriver } from '../types';
import { LocalStorageDriver } from './LocalStorageDriver';
import { S3StorageDriver } from './S3StorageDriver';
import { env } from '../config/env';

let _instance: StorageDriver | null = null;

export function getStorageDriver(): StorageDriver {
  if (!_instance) {
    _instance = env.STORAGE_DRIVER === 's3'
      ? new S3StorageDriver()
      : new LocalStorageDriver(env.UPLOADS_DIR);
  }
  return _instance;
}
