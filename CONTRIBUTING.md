# 贡献指南

欢迎为 `@akairos/avatar-gacha` 贡献新的手绘 SVG 部件、主题套装或优化交互体验！

## 新增部件流程

1. **画布与风格规范**
   - 统一 `viewBox="0 0 128 128"`，扁平填色 + `3px` 墨线描边（无渐变、无发光滤镜）。
   - 同时适配方形与圆形：核心特征（五官、发型轮廓、主体配饰）务必落在以 `(64, 60)` 为中心、半径 `R ≤ 52` 的圆形安全区内。
   - 颜色只取自 `AvatarColors`（`skin`、`outline`、`feat`、`hair`、`shirt`、`cheek`）或 `packages/avatar/src/parts.ts` 顶部的既有常量，不写死新色号。
   - 编号按槽位前缀命名：`bg-`、`pal-`、`face-`、`eyes-`、`brows-`、`mouth-`、`hair-`、`acc-`、`fx-`。**已有编号只增不删不改名**。

2. **注册元数据与 SVG**
   - 在 `packages/avatar/src/catalog.ts` 的 `AVATAR_PARTS` 中登记元数据（若存在遮挡冲突需配置 `allow` 白名单）。
   - 在 `packages/avatar/src/parts.ts` 的 `AVATAR_PART_ART`（或 `AVATAR_PALETTES`）中编写对应 `back` / `front` 图层。
   - 可选：在 `app/avatar/growth.ts` 的 `AVATAR_PART_AUTHORS` 登记你的部件署名（`部件编号 -> GitHub 用户名`）。

3. **生成快照并验证**
   ```bash
   pnpm build:pkg
   node scripts/regen-snapshot.ts
   node scripts/preview-part.ts <你的部件编号>   # 打开 preview/<id>.html 目测方/圆双形态
   pnpm test                                    # 自动全组合校验 SVG 合法性与双向兼容
   ```

4. **新增套装额外校验**
   - 每个套装至少 3 个成员、跨 2 个以上槽位，且成员与 `extras` 之间必须互相兼容。
   - 跑 `node scripts/report-set-odds.ts <set-id>` 与 `pnpm test` 确认未破坏基线概率平衡。
