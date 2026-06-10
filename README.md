# 未来现金流水库

一个用 Vite、pnpm 和 Three.js 做的投资现金流原型。核心隐喻是“家庭现金流水库”：资产作为泉眼向未来生活注水，支出作为出水口，复投把水重新导回资产岛。

## 开发

```bash
pnpm install
pnpm dev
```

## 构建

```bash
pnpm build
```

## 结构

- `src/financeEngine.js`：纯金融计算，不依赖 Three.js。
- `src/sceneAdapter.js`：把金融结果映射成 3D 参数。
- `src/app.js`：Three.js 场景、交互和 UI 更新。
