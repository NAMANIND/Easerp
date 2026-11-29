import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";

/**
 * Where uploaded bytes live. Attachment rows (in Postgres) hold only the metadata and a `storageKey`.
 *
 * Two implementations: LocalDiskStorage (development, single server) and S3Storage (Cloudflare R2, AWS S3, MinIO),
 * chosen with STORAGE_DRIVER=local|s3. Every caller goes through `getStorage()`.
 */
export interface StorageProvider {
  put(key: string, data: Buffer): Promise<void>;
  /** The bytes, or null when the key does not exist. */
  get(key: string): Promise<Buffer | null>;
  delete(key: string): Promise<void>;
}

const SEGMENT = /^[A-Za-z0-9_-]{1,64}$/;

/** Writes to <root>/<key>, where the key is <clientId>/<firmId>/<purpose>/<attachmentId>. Keys are validated so a key can never escape the root folder. */
export class LocalDiskStorage implements StorageProvider {
  private readonly root: string;
  constructor(root: string) {
    this.root = path.resolve(root);
  }

  private resolve(key: string) {
    const segments = key.split("/");
    if (segments.length < 2 || segments.length > 6 || !segments.every((s) => SEGMENT.test(s))) throw new Error("Invalid storage key");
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

/** Any S3-compatible bucket. Files stay private: they are only ever served through the permission-checked route. */
export class S3Storage implements StorageProvider {
  private readonly client: S3Client;
  constructor(private readonly bucket: string, opts: { endpoint: string; accessKeyId: string; secretAccessKey: string; region?: string }) {
    this.client = new S3Client({ region: opts.region ?? "auto", endpoint: opts.endpoint, credentials: { accessKeyId: opts.accessKeyId, secretAccessKey: opts.secretAccessKey } });
  }

  private check(key: string) {
    const segments = key.split("/");
    if (segments.length < 2 || segments.length > 6 || !segments.every((s) => SEGMENT.test(s))) throw new Error("Invalid storage key");
  }

  async put(key: string, data: Buffer) {
    this.check(key);
    await this.client.send(new PutObjectCommand({ Bucket: this.bucket, Key: key, Body: data }));
  }

  async get(key: string) {
    this.check(key);
    try {
      const res = await this.client.send(new GetObjectCommand({ Bucket: this.bucket, Key: key }));
      return res.Body ? Buffer.from(await res.Body.transformToByteArray()) : null;
    } catch (e) {
      const name = (e as { name?: string }).name;
      if (name === "NoSuchKey" || (e as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode === 404) return null;
      throw e;
    }
  }

  async delete(key: string) {
    this.check(key);
    await this.client.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: key }));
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
  if (driver === "s3") {
    const need = (name: string) => {
      const v = process.env[name];
      if (!v) throw new Error(`STORAGE_DRIVER=s3 needs ${name} to be set`);
      return v;
    };
    provider = new S3Storage(need("S3_BUCKET"), {
      endpoint: need("S3_ENDPOINT"),
      accessKeyId: need("S3_ACCESS_KEY_ID"),
      secretAccessKey: need("S3_SECRET_ACCESS_KEY"),
      region: process.env.S3_REGION,
    });
    return provider;
  }
  throw new Error(`Unsupported STORAGE_DRIVER "${driver}". Use "local" or "s3".`);
}
