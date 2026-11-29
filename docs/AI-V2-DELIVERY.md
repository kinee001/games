# AI V2 交付记录

2026-11-29。[升级小馆](https://shengji-friends-table.stoutbike4.chatgpt.site) **v21 已发布成功**，继续公开访问。

- 已部署源码：[`63769030cd8f100dacd2a92929a8732aad0c6563`](https://github.com/kinee001/games/commit/63769030cd8f100dacd2a92929a8732aad0c6563)，固定标签 [`ai-v2-v21`](https://github.com/kinee001/games/tree/ai-v2-v21)。
- [PR #3](https://github.com/kinee001/games/pull/3) 已合并。
- 保存版本：`appgprj_6b099271dbe4819198e2ab477e5ddc0f~appgver_1dafe7e9d528819197e4087aee1de31a`。
- 成功部署：`appgdep_6b0bb0afc1b481919390e9fd296fa5f4`。
- 部署包包含 `.openai/hosting.json` 与 `dist/server/index.js`，与已推送源码一致；包内容哈希 `sha256:37bcf19a163a27d5aa9458eef7f9a86c72967e6f5a242507ae74d0a968aedc24`。

默认高手对上一版 v20 的冻结主验收为 **1092/2048（53.32%）**，按洗牌种子分组约 95% 区间 **51.63%–55.01%**。六组正式评估共 4096 局，非法出牌和失败甩牌都是 0。本机高手出牌 P95 3.31 ms；实际最大值、庄闲差异和统计局限见 [AI-V2.md](AI-V2.md)。提升幅度有限，仍有守庄改进空间，不代表对真人的胜率。

[GitHub Actions](https://github.com/kinee001/games/actions/runs/46226659903) 在 Node 22 全部通过，119 个用例成功、0 失败。云端独立新牌对 v20 为 140/256（54.69%），P95 3.00 ms，0 非法出牌和失败甩牌；不与本机计时混算。云端训练没有选出优于现有冠军的参数，没有自动晋升。原始产物归档在 [`reports/ai-v2/actions-run-46226659903/`](../reports/ai-v2/actions-run-46226659903/)。

发布后通过公开站点 UI 新建一桌三电脑练习局：默认高手正确显示，电脑完成亮主、取底与弃牌，人工合法跟牌后连续完成前两墩并进入第三墩。桌面与手牌布局正常。本次浏览器检查是上线冒烟检查；没有把两墩操作说成整局真人测试，整局规则及下一局通过自动回归覆盖。内存 R2 的 768 次并发 GET 检查无错误、无重复推进，不代表生产容量上限。

给其他 AI 接入时，请从固定标签整组查看 [AI-V2.md 的代码接入说明](AI-V2.md#给其他-ai-的代码接入说明)：核心策略、推断、搜索、共用规则、参数、`makeBotObservation` 和难度调用要一起核对。训练基线和报告只在离线工具使用，不进入生产 Worker。

旧版 [`ai-v1-v20`](https://github.com/kinee001/games/tree/ai-v1-v20) 和线上 v20 保存版本 `appgprj_6b099271dbe4819198e2ab477e5ddc0f~appgver_b3a32b96c08c8191b80a607f43055f92` 继续保留，可回滚整套算法。只替换 `previous.json` 不等于回滚代码。

本交付记录在发布后补记，只修改文档和发布证据，运行中的算法仍对应上述固定提交。
