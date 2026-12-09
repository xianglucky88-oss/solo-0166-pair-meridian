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
```

输入契约和验证场景见 [PROJECT_SPEC.md](PROJECT_SPEC.md)。
