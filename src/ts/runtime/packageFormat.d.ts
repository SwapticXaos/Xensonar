/* The file of the Package Station, `.xenpack` (src/package_station/01_binary_archive.js). Zero runtime bytes.

   It is a copy of the browser storage of Xensonar: every database, record by record, and every localStorage and
   sessionStorage key. Nothing is translated: a record goes back into the store it came from, under the same key.

     bytes      magic "XENPACK4\n", then frames, the footer last
     frame      1 byte tag, 4 bytes length, 4 bytes CRC-32, then at most 1 MiB of payload
     sections   header · storage · runtime · [ database · [ store · record … · store-end ] … · database-end ] … · end
     value      after `storage`, `runtime` and each `record`: one value as a sequence of tokens and binary frames

   Three steps of trust when a package is read:
     1. `reader()` guarantees frames: tag, length, checksum, order of the bytes. What the JSON says is still unchecked.
     2. `walk()` checks sections: known kinds, their order, counts, schemas. It throws at the first contradiction.
     3. Only the contents of a record stay unchecked: they are `any`, and whoever reads that store validates them. */

import type { ArchiveScope } from './packageStation';

/* --- Bytes --- */

export type ArchiveFrame = JsonFrame | BinaryFrame | FooterFrame;

/** Tag 1: an `ArchiveSection` or a `ValueToken`. Unchecked JSON; the place that reads it knows which one must come. */
export interface JsonFrame {
  tag: 1;
  value: any;
  bytes?: undefined;
}
/** Tag 2: up to 1 MiB of the buffer, Blob or number list that was announced by the token before. */
export interface BinaryFrame {
  tag: 2;
  bytes: Uint8Array;
  value?: undefined;
  slice(): Blob | Promise<Blob>;
}
/** Tag 3: the last frame. The reader has already compared it with what it read. */
export interface FooterFrame {
  tag: 3;
  value: ArchiveFooter;
  bytes?: undefined;
}
export interface ArchiveFooter {
  /** CRC-32 over all frames before it. */
  checksum: number;
  frames: number;
}

/** Random access to a finished package, wherever it lies. Offsets and lengths in bytes. */
export interface ArchiveSource {
  size: number;
  read(offset: number, length: number): Promise<Uint8Array>;
  slice(offset: number, length: number): Blob | Promise<Blob>;
}
/** A package that was written by the station itself. */
export type ArchiveFile = PrivateArchiveFile | OtherArchiveFile;
/** In the private file system of the browser. */
export interface PrivateArchiveFile extends ArchiveSource {
  kind: 'opfs';
  /** Name of the spool: 'export', 'incoming' (package to import) or 'rollback' (state before the import). */
  name: string;
  file: File;
  remove(): Promise<void>;
}
/** 'idb' = in parts in the transport database, 'direct' = the file the player picked. */
export interface OtherArchiveFile extends ArchiveSource {
  kind: 'idb' | 'direct';
  name?: string;
  file?: undefined;
  remove(): Promise<void>;
}
/** Where a package is written to. `close` hands over the finished file, `abort` leaves nothing behind. */
export interface ArchiveSink {
  kind?: 'opfs' | 'idb';
  name?: string;
  write(bytes: Uint8Array): Promise<void>;
  close(): Promise<ArchiveFile>;
  abort(): Promise<void>;
}
export interface ArchiveWriter {
  json(value: ArchiveSection | ValueToken | TextToken): Promise<void>;
  raw(bytes: Uint8Array): Promise<void>;
  finish(): Promise<ArchiveFile>;
}
export interface ArchiveReader {
  /** Compares the magic. */
  init(): Promise<void>;
  /** Next frame; throws when it is cut off or its checksum is wrong. */
  next(): Promise<ArchiveFrame>;
  /** Bytes read so far. */
  readonly offset: number;
}

/* --- Sections --- */

export type ArchiveSection =
  | ArchiveHeader
  /** Followed by a value: `StoredKeys`. */
  | { kind: 'storage' }
  /** Followed by a value: `WorkspaceRuntime` or null. */
  | { kind: 'runtime' }
  | { kind: 'database'; schema: DatabaseSchema }
  | { kind: 'store'; name: string }
  /** Followed by a value: `ArchiveRecord`. */
  | { kind: 'record' }
  | { kind: 'store-end'; count: number }
  | { kind: 'database-end' }
  | { kind: 'end'; databases: number; records: number };

export interface ArchiveHeader {
  kind: 'header';
  schema: 'xensonar.browser-workspace';
  /** 4 = everything, 5 = with a choice of contents, 6 = with the melodic projects as records (test origins only, not importable).
      7 is prepared in the checks but refused by `walk`. */
  version: number;
  /** ISO 8601 */
  createdAt: string;
  databases: number;
  /** From version 5 on. */
  scope?: ArchiveScope;
  /** Only version 6. */
  xmem?: ArchivedMelodicRepository;
}

/** Key and text, as `localStorage` holds them. */
export type StoredKey = [key: string, text: string];
export interface StoredKeys {
  local: StoredKey[];
  session: StoredKey[];
}

/** Shape of one database, enough to create it again. */
export interface DatabaseSchema {
  name: string;
  version: number;
  stores: StoreSchema[];
  /** Only while a package is read: stores of this database that already came by. */
  _stores?: Set<string>;
}
export interface StoreSchema {
  name: string;
  /** null = the key is kept beside the value. */
  keyPath: string | string[] | null;
  autoIncrement: boolean;
  indexes: { name: string; keyPath: string | string[]; unique: boolean; multiEntry: boolean }[];
}

/** One record of a store. The value is whatever that store holds; the station does not interpret it. */
export interface ArchiveRecord {
  key: any;
  value: any;
}

/** What `walk` knows about a package once it has read all of it without a contradiction. */
export interface ArchiveContents {
  version: number;
  storage: StoredKeys;
  /** null unless the package was read with a visitor. */
  runtime: import('./packageStation').WorkspaceRuntime | null;
  databases: number;
  records: number;
  /** Names of the databases. */
  names: string[];
  schemas: DatabaseSchema[];
  scope: ArchiveScope | null;
  xmem: ArchivedMelodicRepository | null;
}

/* --- Values: structured clone, written down --- */

/** Tokens with an `id` can be meant again later by a `ref`; that keeps shared and circular references. */
export type ValueToken =
  | { t: 'primitive'; v: null | boolean }
  | { t: 'undefined' }
  /** As text, because JSON has no −0, NaN and Infinity. */
  | { t: 'number'; v: string }
  | { t: 'bigint'; v: string }
  /** A value without references, dates or binary data, in one piece. */
  | { t: 'json'; v: any }
  /** A long text; `TextToken`s follow until `length` characters are there. */
  | { t: 'string'; length: number }
  | { t: 'ref'; id: number }
  /** Binary frames follow until `size` bytes are there. */
  | { t: 'buffer'; id: number; size: number }
  | { t: 'blob'; id: number; size: number; mime: string; name: null; modified: null }
  | { t: 'file'; id: number; size: number; mime: string; name: string; modified: number }
  /** At least 64 numbers: `length` × 8 bytes of Float64 follow. */
  | { t: 'numarray'; id: number; length: number }
  /** Typed array; its buffer follows as a value of its own. `offset` in bytes, `length` in elements. */
  | { t: 'view'; id: number; kind: string; offset: number; length: number }
  | { t: 'date'; id: number; v: string }
  | { t: 'regexp'; id: number; source: string; flags: string }
  /** `count` pairs of key and value follow. */
  | { t: 'array'; id: number; length: number; count: number }
  | { t: 'object'; id: number; length?: undefined; count: number }
  /** `length` pairs, or for a set values, follow. */
  | { t: 'map' | 'set'; id: number; length: number };

/** A piece of a long text; it only comes after a `string` token. */
export interface TextToken {
  t: 'text';
  v: string;
}

/* --- Melodic projects as single records (XMEM; test origins only) --- */

/** Which store holds the melodic projects, seen from outside: the state must be the same before and after an export. */
export type MelodicRepositoryWitness = AbsentMelodicRepository | PresentMelodicRepository;

/** The projects lie, as in every normal browser, in localStorage. */
export interface AbsentMelodicRepository {
  active: false;
  available: false;
  markerRaw: string | null;
  headVersion?: undefined;
  phase?: undefined;
}
export interface PresentMelodicRepository {
  /** The database is the one that counts, not localStorage. */
  active: boolean;
  available: true;
  /** Text of the localStorage key that makes it active. */
  markerRaw: string | null;
  released: boolean;
  releaseRaw: string | null;
  /** Projects that count, sorted; null while the database is not active. */
  recordIds: string[] | null;
  headVersion: number;
  revision: number;
  /** SHA-256 over the list of the projects. */
  digest: string;
  count: number;
  /** SHA-256 of the old localStorage text the projects came from. */
  legacyHash: string;
  epochId: string | null;
  phase: string;
}

/** The same in the header of a package. */
export interface ArchivedMelodicRepository {
  schema: 1;
  db: string;
  active: boolean;
  released: boolean;
  sourceHash: string;
  revision: number;
  digest: string;
  count: number;
  headVersion: number;
  epochId: string | null;
  phase: string;
}
