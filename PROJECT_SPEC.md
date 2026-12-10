# Pair Meridian 产品说明

按样本身份绑定左右塔以及多正例和排除规则，在分块归一化中聚合全局损失及双端梯度。

## 输入及运行契约

- objective 接收 shards、positives 及可选 exclusions。每个分片有唯一 name，各侧嵌入以 id、vector 和可选 weight 表示。
- 调用在全批身份轴上构造可见候选集合。每个活跃锚的正例等权，锚之间按 weight 归一化；temperature 与 rightFraction 控制温度和双向混合。
- 嵌入先做 L2 归一化。分块扫描把对数归一化与两侧导数分开计算，最后将导数投影回原坐标并按输入分片交付。
- 密集参照用于小样本验算；finiteDifference 与 compareBatches 可核对坐标和整批。执行发生在单个进程，分片表示输入数据归属。

## 公开接口

`objective`, `denseReference`, `finiteDifference`, `checkCoordinate`（及 `verifyCoordinate`、`coordinateCheck`、`probeCoordinate` 等别名），`compareBatches`

## 单坐标核对契约

`checkCoordinate(input, { side, id, axis }, amplitude, options?)` 面向指定塔、样本身份与原坐标，使用完整批次的 `denseReference` 损失独立核对局部变化。

- 目标按 `id` 跨分片解析，与分片次序无关；非法塔、缺失身份或越界轴在计算前抛出 `RangeError`。
- `amplitude` 是调用方给出的核对幅度上限（默认 `1e-5`，须为有限正数）。核对器在每一侧不超过该上限的范围内选择实际落值合法且不同于原值的坐标：先取 `x ± amplitude` 的 IEEE-754 结果；坍缩、溢出或越过 `1e100` 坐标上限时，在 bound 内收缩步长并尝试相邻可表示坐标。
- 变化率按实际达到的两侧坐标计算：`rate = (lossPlus - lossMinus) / (plusCoordinate - minusCoordinate)`；报告同时给出 `minusCoordinate`、`plusCoordinate`、两侧损失与 `lossDelta`。
- 两侧不能同时满足“合法且不同于原值”时，返回 `status: 'unverifiable'`（`ok/verified/verifiable` 为 false，`rate` 为 null，附 `reasons` 与 `message`），不得报告成零变化。
- 两侧坐标可核对时返回 `status: 'verified'`；`lossesEqual` 对两次损失做严格相等比较：完全相等时 `changeKind: 'exact-equal-losses'`、`rate` 为 0（例如轴对齐饱和径向坐标），存在任何细微非零差异时 `changeKind: 'nonzero-loss-change'` 且 `lossDelta`/`rate` 保留原值，不做容差清零。
- `finiteDifference` 的普通调用仍返回数值（内部使用同一核对核心，无法核对时抛出 `RangeError`）；通过 `{ report: true }` 选项或对象形式幅度调用时返回结构化报告。

`node examples/workflows.js probe` 覆盖普通坐标对照解析梯度、大坐标小幅度无法核对、大幅度实际坐标核对、饱和坐标精确等损失与分片重排身份稳定。

## 运行场景

### 分块目标与密集参照

建立跨分片多正例，接着分别用分块和密集计算整批损失。绝对误差低于 1e-10。非法引用在计算前被拒绝。

`node examples/workflows.js reference`

### 分片次序与分块规模对照

更换分片次序和块大小，接着按全局身份对齐报告。损失和两侧嵌入梯度一致。身份无法对应时比较失败。

`node examples/workflows.js order`

### 解析梯度与有限差分核对

分别扰动两侧原坐标，接着对比 21 个梯度分量。误差低于 2e-8。差分调用拒绝不存在的坐标身份。

`node examples/workflows.js gradients`

### 单向目标仍回传候选侧贡献

仅启用左查询方向，接着按原分片收集双侧梯度。右侧负例得到梯度且右查询损失为空。有目标权重却无活跃查询时拒绝。

`node examples/workflows.js ownership`

### 关系一致性校验

解析两侧身份与正例，接着核对屏蔽项和目标身份。只允许已登记且可见的正例。屏蔽正例或引用缺失均失败。

`node examples/workflows.js masks`

### 小温度下的稳定归一化

把内积放大，接着计算逐行稳定负对数损失。结果有限且与密集参照相符。非法温度在构建选项时拒绝。

`node examples/workflows.js saturated`
