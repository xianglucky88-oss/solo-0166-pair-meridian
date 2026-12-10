# Pair Meridian

双塔模型跨分片多正例对比损失库。使用 Node.js 20 或更新版本，依赖随 Node.js 提供。

## 快速开始

```js
import { objective } from './src/index.js';

const batch = {
  shards: [
    { name: 'a', left: [{ id: 'image', vector: [1, 1] }], right: [] },
    { name: 'b', left: [], right: [
      { id: 'caption-1', vector: [1, 0] },
      { id: 'caption-2', vector: [2, 1] },
    ] },
  ],
  positives: [['image', 'caption-1'], ['image', 'caption-2']],
};
console.log(objective(batch, { tileSize: 1 }));
```

## 本地验证

```sh
npm run build
node examples/workflows.js reference
node examples/workflows.js order
node examples/workflows.js gradients
node examples/workflows.js ownership
node examples/workflows.js masks
node examples/workflows.js saturated
node examples/workflows.js probe
```

## 单坐标独立核对

`checkCoordinate(input, { side, id, axis }, amplitude)`（别名 `verifyCoordinate`、`coordinateCheck`、`probeCoordinate` 等）在指定塔、样本身份与原坐标上，用完整批次的密集参照损失独立核对局部变化：

- 调用方给出的 `amplitude`（默认 `1e-5`）是核对幅度上限；核对器在 `[x-amplitude, x+amplitude]` 内解析两侧实际达到的合法坐标（按 IEEE-754 实际落值回读），变化率按实际坐标跨度计算：`rate = (lossPlus - lossMinus) / (plusCoordinate - minusCoordinate)`。
- 若上限内找不到两侧都合法且不同于原值的坐标（例如大坐标在小幅度下浮点坍缩、或触及 `1e100` 坐标边界），返回 `status: 'unverifiable'` 的结构化报告（含 `reasons` 与 `message`），而不是给出伪造的零变化。
- 实际核对的坐标始终返回 `minusCoordinate`/`plusCoordinate`（及 `coordinates`、`minus`/`plus` 等别名）；`lossesEqual` 以严格相等区分“损失确实相等”（如轴对齐饱和径向坐标的真实零梯度）与“存在细微非零变化”，后者的 `lossDelta` 与 `rate` 保留完整浮点值，不做阈值清零。
- 身份按 `id` 跨分片解析，调整分片次序后核对的仍是同一样本。
- 普通调用 `finiteDifference(input, target, options, step)` 仍返回数值；传入 `{ report: true }` 或把幅度/配置作为对象传入时返回同一份结构化报告。无法核对的数值调用以 `RangeError` 明确拒绝。

`node examples/workflows.js probe` 用大坐标坍缩、饱和精确等损失、真实坐标核对与分片重排四个场景自检上述契约。

输入契约和验证场景见 [PROJECT_SPEC.md](PROJECT_SPEC.md)。
