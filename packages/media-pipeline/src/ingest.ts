import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import {
  type Asset,
  type AssetChannel,
  type AssetProvenance,
  nowIso,
  slugId,
} from "@auto-clip/shared";

export interface IngestRequest {
  channel: AssetChannel;
  source_path: string;
  tags?: string[];
  provenance: Omit<AssetProvenance, "channel"> & { channel?: AssetChannel };
}

export interface AssetStore {
  root: string;
  index_path: string;
}

export function openAssetStore(root: string): AssetStore {
  mkdirSync(root, { recursive: true });
  const index_path = join(root, "index.json");
  if (!existsSync(index_path)) {
    writeFileSync(index_path, "[]\n", "utf8");
  }
  return { root, index_path };
}

export function listAssets(store: AssetStore): Asset[] {
  return JSON.parse(readFileSync(store.index_path, "utf8")) as Asset[];
}

function saveAssets(store: AssetStore, assets: Asset[]): void {
  writeFileSync(store.index_path, JSON.stringify(assets, null, 2) + "\n", "utf8");
}

function validateProvenance(channel: AssetChannel, p: AssetProvenance): void {
  if (channel === "own" && !p.owner && !p.rights_note) {
    throw new Error("own ingest requires owner or rights_note");
  }
  if (channel === "overseas") {
    if (!p.source_url) throw new Error("overseas ingest requires source_url");
    if (!p.license_asserted) {
      throw new Error("overseas ingest requires license_asserted (no license → no publish)");
    }
    if (!p.asserted_by) throw new Error("overseas ingest requires asserted_by");
  }
  if (channel === "ai") {
    if (!p.model) throw new Error("ai ingest requires model");
    if (!p.prompt_summary) throw new Error("ai ingest requires prompt_summary");
    p.ai_generated = true;
  }
}

/**
 * AssetIngest placeholders for own / overseas / ai.
 * Copies local file into store; does NOT bypass DRM / paywalls.
 */
export function ingestAsset(store: AssetStore, req: IngestRequest): Asset {
  if (!existsSync(req.source_path)) {
    throw new Error(`ingest source missing: ${req.source_path}`);
  }

  const provenance: AssetProvenance = {
    ...req.provenance,
    channel: req.channel,
    acquired_at: req.provenance.acquired_at ?? nowIso(),
  };
  if (req.channel === "ai") provenance.ai_generated = true;
  validateProvenance(req.channel, provenance);

  const id = slugId(`asset_${req.channel}`);
  const destDir = join(store.root, req.channel);
  mkdirSync(destDir, { recursive: true });
  const dest = join(destDir, `${id}_${basename(req.source_path)}`);
  copyFileSync(req.source_path, dest);

  const asset: Asset = {
    id,
    path: dest,
    channel: req.channel,
    tags: req.tags ?? [],
    duration_sec: 5,
    provenance,
  };

  const all = listAssets(store);
  all.push(asset);
  saveAssets(store, all);
  return asset;
}

/** Seed store from fixtures catalog (demo / cold-start stock). */
export function seedFromFixtures(
  store: AssetStore,
  fixturesDir: string,
): Asset[] {
  const catalogPath = join(fixturesDir, "catalog.json");
  if (!existsSync(catalogPath)) {
    throw new Error(`fixtures catalog missing: ${catalogPath}`);
  }
  const catalog = JSON.parse(readFileSync(catalogPath, "utf8")) as Array<{
    file: string;
    channel: AssetChannel;
    tags: string[];
    provenance: Omit<AssetProvenance, "channel">;
  }>;

  const created: Asset[] = [];
  for (const item of catalog) {
    const source_path = join(fixturesDir, item.file);
    created.push(
      ingestAsset(store, {
        channel: item.channel,
        source_path,
        tags: item.tags,
        provenance: item.provenance,
      }),
    );
  }
  return created;
}
