# 官制图谱 · 中国历代职官数据库

研究工作本 v0.1.0 · 2026-12-09

这是面向学术编纂的初版：以大规模官名索引为底层，保留来源与原始编号，再逐步补入有出处定位的制度释义。33,955 条索引记录数，不是已经审定的独立官职数/完整覆盖率。

## 打开与使用

网页版：[官制图谱](https://rosemori.github.io/ChinaHistoricalOfficialTitles/)。在浏览器中直接检索，无需下载或安装。GitHub Pages 从 `main` 分支发布，后续推送更新后会自动重新部署。

下载仓库 ZIP 并解压后，直接用浏览器打开 `dist/index.html`；所有检索资产均在本地，无需安装依赖或联网。也可打开单文件版本 `Guanzhi_Atlas.html`。单文件版本的检索与 JSON/CSV 导出均可离线运行。

SQLite 数据库以无损压缩文件 `dist/guanzhi.sqlite.gz` 提供，避免大文件传输限制；解压后得到 `guanzhi.sqlite`，数据内容完全相同。macOS 可双击解压，或在项目根目录运行：

```sh
gzip -dk dist/guanzhi.sqlite.gz
```

网页检索不需要解压数据库；只有直接使用 SQLite 时才需要这一步。离线构建会同时生成原始数据库和压缩副本，Git 只跟踪压缩副本。

功能包括：繁简官名、异名、拼音及英文检索；时代、性质、资料层级和译名状态筛选；最多四条跨时代对照；浏览器书签；记录详情、来源及引文；检索结果 CSV/JSON 导出；历代覆盖情况；文献与质量审计。

书签只存于当前浏览器，不是云端账号数据。精确检索按名称、异名、拼音、英译或编号匹配；一般检索忽略拼音空格与声调。繁简检索使用字符映射，不承担古文字异体考释。

## 实际内容

| 内容 | 数量与状态 |
|---|---|
| CBDB 原始行 | 33,957 |
| 可检索索引 | 33,955（移除 1 条未知占位行；隔离 1 条乱码行） |
| 原表有效英译 | 6,335（不含“尚未翻译”占位值） |
| 原表注明 Hucker | 2,378（转引标记，原书尚未逐条复核） |
| 编辑研究入口 | 47（释义草稿） |
| 已核译名 | 9（含秦汉导论译法和明代辞典个别条目） |
| 全条目学术审定 | 0 |

主要索引覆盖唐、宋、辽、金、元、明、清。1,675 条原 c_dy=1 数据保留为“早期综合·待分期”：上游字典标签为“漢前”，但数据中存在太守等跨期官名，不能直接归于先秦。秦汉、魏晋南北朝、隋和五代十国目前以少量研究入口覆盖；西夏尚无独立记录。商代与西周入口需补甲骨、金文逐条证据。

本版未生成所谓“完整官制组织图”：尚未有经过逐条考证的关系边。品秩、机构隶属和官职存续时间未核实即留空。历代官制页面的朝代年代只用于浏览。

## 来源

CBDB `code-office` 2024-08-13 快照：提交 `8f8f0b02d1050e721a077953fff90571ce29eeb8`。原始 TSV、文件 blob 标识和构建校验值均保留。

- [CBDB 原始快照](https://github.com/cbdb-project/code-office/tree/8f8f0b02d1050e721a077953fff90571ce29eeb8)
- [CBDB 授权条款](https://cbdb.hsites.harvard.edu/cbdb-data-licensing-terms)
- Charles O. Hucker, *A Dictionary of Official Titles in Imperial China*. Stanford University Press, 1985。少量导论词语经网页 OCR 核对；批量记录内的 Hucker 译名为 CBDB 转引，不假称逐条查阅原书。
- Ying Zhang, Susan Xue, Zhaohui Xue, Li Ni, [《明代职官中英辞典》第三版](https://escholarship.org/uc/item/2bz3v185)，2020-04-30。已核个别大学士及左丞相条目。
- 《汉书》卷十九、《晋书》卷二十四、《隋书》卷二十八、《新唐书》卷四十六及中文研究参考书。各自核验程度在文献页标示。书目确认不等于读过全文；中文专著的逐条摘录与页码考证尚未完成。

## 数据结构与再构建

`data/` 保留源数据、编辑研究入口、来源书目和出处元数据。`schema.sql` 定义 SQLite 关系结构；`scripts/build.py` 可重复离线构建；`scripts/verify.cjs` 验证检索行为与关键数据状态。

```sh
python3 scripts/build.py
node scripts/verify.cjs
node scripts/verify-ui.cjs
python3 scripts/package.py
```

SQLite 表：`offices`、`aliases`、`translations`、`evidence`、`research_notes`、`relations`、`sources`、`periods`、`dataset_versions`。关系表当前为空，避免制造未经证实的上下级关系。编辑释义与 CBDB 索引保留不同 ID；同名不自动合并。

## 已验证及限制

- 数据库完整性与外键检查通过。
- 检索测试覆盖繁简等价、拼音声调、时代限制、精确匹配、英文与编号查询、书签、译名状态和异常行隔离。
- JavaScript 语法检查通过。
- DOM 桩单元检查覆盖初始渲染、搜索、详情、书签、对照台、导航和空结果；这不替代真实浏览器检查。
- 已在 GitHub Pages 线上页面完成真实浏览器检查：主页加载、官名检索、时代筛选、条目详情与重置正常；跨浏览器兼容性及所有下载操作尚未全面测试。
- 网页版通过 GitHub Pages 托管；离线页面与数据也可下载使用。

## 许可

导入数据与编辑释义以 [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) 提供：注明 CBDB 与本项目的来源和修改，限非商业使用，以相同许可共享。上游当前数据存在分版本授权差异；本项目固定使用早期快照，不自动抓取新版本。

OpenCC 字符映射依 Apache 2.0 使用，许可见 `data/OpenCC-LICENSE.txt`。外链研究著作、辞典本身仍属各自权利人；本项目不打包或再分发整书 PDF。
