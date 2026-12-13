# auto-clip（剪粉）— 全自动剪辑获流通路 MVP

纯流水线：**自动构思 → 混剪成片 → 导出可手动发布包** → 运营发支付宝生活号+ → 涨粉。

- **发布主路径**：`alipay/manual`（`ALIPAY_PUBLISH_MODE=manual`）
- **`alipay/api`**：可插拔空壳，无真实密钥不加载/不伪造
- **变现**：Deferred
- **无完整 Web**

## 快速开始

```bash
npm install
npm run fixtures    # 生成假素材
cp .env.example .env
npm run demo        # 一键跑通 → publish-pack/<job_id>/
```

详见 [docs/local-demo.md](docs/local-demo.md)、[docs/cold-start-checklist.md](docs/cold-start-checklist.md)。

## 目录

```text
apps/cli                 # 流水线控制 CLI
apps/worker              # 最小 worker（同链路 once）
packages/idea-engine
packages/script-gen
packages/media-pipeline  # ingest(own|overseas|ai) + FFmpeg 混剪 + QC
packages/publishers/     # core + alipay/manual + alipay/api
packages/analytics       # CLI/CSV 涨粉
packages/account-reactivation
packages/monetization    # Deferred 空位
config/publish_cadence.yaml
assets/fixtures/
```

## 安全

勿把支付宝私钥写入仓库或聊天。`.env.example` 仅变量名。
