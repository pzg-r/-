# 本地跑通最小演示

## 依赖

- Node.js ≥ 20
- FFmpeg（`ffmpeg` 在 PATH）

## 安装

```bash
npm install
# 生成假素材（若尚未生成）
npm run fixtures
cp .env.example .env   # ALIPAY_PUBLISH_MODE=manual
```

## 一键演示

```bash
npm run demo
```

成功后会在 `publish-pack/<job_id>/` 写出：

- `video.mp4` / `cover.jpg`
- `copy.json`（标题、摘要、AI 标识文案）
- `asset_manifest.json`
- `compliance_checklist.md`
- `UPLOAD_STEPS.md`

## 分步

```bash
npm run cli -- seed
npm run cli -- ideas --niche lifestyle
npm run cli -- script --job <job_id>
npm run cli -- render --job <job_id>
npm run cli -- approve --job <job_id> --yes
npm run cli -- pack --job <job_id>
npm run cli -- status --job <job_id>
```

## 冷启动自检

```bash
npm run cli -- account init --operator demo
npm run cli -- account checklist
```

## Analytics（涨粉占位）

```bash
npm run cli -- analytics record --content-id manual-1 --job <job_id> --audit approved \
  --impressions 1000 --plays 400 --likes 20 --followers-delta 5 --days-since-last 3
npm run cli -- analytics summary
```

## 说明

- `ALIPAY_PUBLISH_MODE=api` 时 `alipay/api` 为空壳：无真实密钥则拒绝启用，**不编造密钥**。
- 变现模块 Deferred，见 `packages/monetization`。
