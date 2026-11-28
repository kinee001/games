# 真实离线验证数据

- `heldout-normal/expert/master.json`：冻结冠军的独立 64 个种子、每种子 8 局，双方队伍互换、庄家座位全轮换。
- `heldout-untrained-expert.json`：相同最终集上的未训练战术权重对照，仅用于消融报告，没有重新选参数。
- `heldout-no-trump/hearts.json`：独立种子的固定主牌补充测试。
- `raw/*.json.gz`：上述报告完整 JSON 的无损 gzip，包括每次决策计时。外层 JSON 保留可直接查看的完整每局种子、胜负、分数、抠底和升级数据。`gunzip -c` 可读取原始文件。
- `training/`、`training-v2/`、`training-v3/`：每代全部候选、权重、多风格对战统计和预算记录。
- `selected-candidate-v3.json`（当前冠军）、`selected-candidate.json` 和 `selected-candidate-v2.json`（历史）：仅用筛选集选出的候选；`heldoutSeedsUsed: false` 表示筛选当时未用最终集。
- `training-ablation.json`：训练候选与未训练版在最终集的配对 bootstrap 差值区间。
- `api-concurrency.json`：内存 R2 替身的 8 房间 × 4 客户端并发测试，不代表真实生产容量。
- `initial-expert.json`：早期试验，样本小、代码与最终版不同，仅保留研发记录。

所有数据均来自合成牌局，不含真人对战数据、身份令牌或秘密凭据。时间测量来自开发机 Node 24.22.3，受 JIT/GC/机器负载影响。最终胜率、方法和限制见 [AI 报告](../../docs/AI.md)。

`development-v1/` 和 `development-v2/` 保留研发阶段的已退役评估，不能和根目录的最终版合并统计；最终测试起始种子为 2,000,000。

- `actions-run-46178168997/`：已成功完成的 GitHub Actions 运行报告、候选参数、训练记录与完整原始 gzip；远端 artifact 到期后仍可从仓库取回。
- `combined-expert.json`：同一冻结策略的两批独立胜负合并，共 481/768 胜（62.63%）；计时仍按本机/云端分别报告。
