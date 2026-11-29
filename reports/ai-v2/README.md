# AI V2 实验与验收证据

正式说明见 [docs/AI-V2.md](../../docs/AI-V2.md)。全部为合成牌局。

| 文件/目录 | 性质 |
| --- | --- |
| `protocol.json` | 最终评估前冻结的源哈希、种子范围和验收门槛 |
| `heldout-*.json` | 六组冻结后独立评估；合计 4096 局，主评估 2048 局 |
| `release-gate.json` | 当前源码与冻结报告一致性及验收门槛结果 |
| `api-concurrency.json` | 内存 R2 CAS 并发模拟，有明确性能范围限制 |
| `training/` | 本轮参数进化的四代提案、拒绝原因与训练结果 |
| `selected-candidate.json` | 多对手验证筛选结果，不是最终胜率 |
| `validation-{normal,master}.json` | 最终冻结前的档位验证，不能混入正式测试 |
| `development/` | 开发期探索和消融，含已放弃方案，不用于最终统计 |
| `raw/*.json.gz` | 同名 JSON 的无损完整版，包含逐次决策计时 |
| `actions-run-46226659903/` | Node 22 云端成功运行的训练、筛选、独立测试及来源信息；仅归档 actions 新产物，未复制旧报告 |

压缩前的报告完整保存在对应目录的 `raw/`；常规 JSON 保留每局种子、座位、结果和决策数量，便于审阅。可用 `gzip -dc reports/ai-v2/raw/heldout-expert-v20.json.gz` 查看主报告全文。开发期早期报告的算法身份及实验开关可能与最终代码不同，仅作研究记录。

基线 v20 来源：`ai-v1-v20` / `4d39cf5fe5af92d3978c75e2cdbecd68f0280d33`。报告中 `sourceHash` 标识运行算法及正式参数，`v20Hash` 标识完整冻结对照组。训练与筛选报告记录其运行时的参数身份，最终冻结后报告应统一为 `89f69af348c22b5eff9da3e8253d0feae2ff728611550e58b9034d130da8e5c6`。
