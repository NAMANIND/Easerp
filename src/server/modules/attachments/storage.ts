import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

/**
 * Where uploaded bytes live. Attachment rows (in Postgres) hold only the metadata and a `storageKey`.
 *
 * Today there is one implementation, LocalDiskStorage (fine for development and a single server).
 * SEAM FOR PRODUCTION: add an S3-compatible provider (R2 / S3 / MinIO) implementing this same interface, and
 * select it with STORAGE_DRIVER=s3 in `getStorage()` below. Nothing else in the app needs to change, because every
 * caller goes through `getStorage()`.
 */
export interface StorageProvider {
  put(key: string, data: Buffer): Promise<void>;
  /** The bytes, or null when the key does not exist. */
  get(key: string): Promise<Buffer | null>;
  delete(key: string): Promise<void>;
}

const SEGMENT = /^[A-Za-z0-9_-]{1,64}$/;

/** Writes to <root>/<orgId>/<attachmentId>. Keys are validated so a key can never escape the root folder. */
export class LocalDiskStorage implements StorageProvider {
  private readonly root: string;
  constructor(root: string) {
    this.root = path.resolve(root);
  }

  private resolve(key: string) {
    const segments = key.split("/");
    if (segments.length !== 2 || !segments.every((s) => SEGMENT.test(s))) throw new Error("Invalid storage key");
    const full = path.resolve(this.root, ...segments);
    if (!full.startsWith(this.root + path.sep)) throw new Error("Invalid storage key");
    return full;
  }

  async put(key: string, data: Buffer) {
    const file = this.resolve(key);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, data, { flag: "wx" }); // never overwrite an existing file
  }

  async get(key: string) {
    try {
      return await readFile(this.resolve(key));
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw e;
    }
  }

  async delete(key: string) {
    await rm(this.resolve(key), { force: true });
  }
}

let provider: StorageProvider | null = null;

/** The configured storage. UPLOAD_DIR (default ".uploads" in the project) is used by the local driver. */
export function getStorage(): StorageProvider {
  if (provider) return provider;
  const driver = process.env.STORAGE_DRIVER ?? "local";
  if (driver === "local") {
    provider = new LocalDiskStorage(process.env.UPLOAD_DIR ?? path.join(process.cwd(), ".uploads"));
    return provider;
  }
  // if (driver === "s3") { provider = new S3Storage({ endpoint, bucket, credentials from env }); return provider; }
  throw new Error(`Unsupported STORAGE_DRIVER "${driver}". Only "local" is implemented; see storage.ts for the S3 seam.`);
}
