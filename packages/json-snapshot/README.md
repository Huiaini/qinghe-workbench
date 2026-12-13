# JSON Snapshot

独立的 JavaScript 模块，按顶层字段比较两份 JSON 对象。使用 ES 模块，无运行时依赖。

```js
import { JsonSnapshot } from './index.js';

const saved = new JsonSnapshot({ title: 'Draft', pinned: true });
const current = new JsonSnapshot({ title: 'Ready' });
console.log(current.diff(saved));
// { json: '{"title":"Ready"}', removed: ['pinned'] }
```

没有变更时返回 null。encode() 返回完整 JSON 字符串。嵌套对象按序列化结果比较，键顺序改变也可能触发更新。字段值为 undefined 时视为缺失。输入应为可序列化的普通对象。

在本目录执行 `node --test index.test.js` 即可验证。可以单独复制本目录并按 [MIT](LICENSE) 使用，保留版权和许可全文。

Copyright © 2026 yanyu03
