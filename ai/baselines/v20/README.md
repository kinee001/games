# 冻结的线上 v20 对照

来自 Git 标签 `ai-v1-v20`，提交 `4d39cf5fe5af92d3978c75e2cdbecd68f0280d33`。仅将参数模块中的 JSON 导入地址调整为本目录 `weights.json`；策略和规则保持原样。`manifest.json` 保存原始各文件哈希，`tests/bot-v2.test.mjs` 归一化该导入地址后验证。

本目录仅用于离线评估，不被生产 Worker 导入。请勿随当前算法修改，否则会失去固定对照。
