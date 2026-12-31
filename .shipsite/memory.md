# Site memory

<!-- site-memory/1 -->

What this site's agents (the engineer, its repairs, the designer and the maker) decided and learned, so a mistake fixed once stays fixed.
Every build, repair and design run reads it first. It is your file: edit, add or delete any line, and add sections of your own.
One line per entry: `- date · what — why: reason (from where)`.
An owner decision that relays your words reads `- date · intent — owner's words: "…" — examples, not rules: … — why: …`: your words kept verbatim, the intent in one sentence, and what you named only as an example.

## Owner decisions
_(none yet)_

## Never do
_(none yet)_

## Product decisions
_(none yet)_

## Open issues
- 2026-12-31 · Circle Crop: live runtime verification still pending from the 2026-12-31 repair — (a) Plausible tag executing in a real browser on https://circlecropapp.com (config src plausible.shipsolo.io/js/script.js + data-domain ci — why: The repair's run_command/quick_check were refused the entire session by cf_included_quota (~30 polls across hours, never reset), so the prepared browser probe (.cache/check.mjs) never ran. Next run: run these two probes first, then mark orq_r1t9vzz98a and orq_ (from run_6e0f6a80-3f7)
- 2026-12-26 · Circle Crop 设计阶段无法渲染首页草稿：站长本月关闭了 Cloudflare 浏览器检查，render_draft 报 owner_browser_unavailable；设计已改用 self_check_draft 验证并通过，草案保留在 check_design 文档旁。 — why: 2026-12 设计轮 render_draft 失败，站长选择不加浏览器成本；后续轮次同样直接用 self_check_draft，不必重试渲染。 (from run_ea154529-e92-design)

## Lessons
- 2026-12-27 · Local probe runs: `python3 -m http.server` answers 501 to the kit's POST /api/_site/events beacon — filter exactly that console line in local probes and judge console-clean on the deployed origin (verify_live), where the — why: Hit as a false console-clean failure in t16 and t17 owner probes; the deployed preview passed console-clean in verify_live, so the 501 is the local fixture server, not the product. (from run_4ce487d0-715)
- 2026-12-27 · Circle Crop 设计定稿：美学方向 Marigold Ring（暖金 #ffc94d 场地 + 白工具卡 + 深墨青 #0b5351 圆环唯一字形，Gantari 字族）；工具三核心操作=任意宽高比上传、Size/Zoom 调圆径、拖拽圆环手柄+Offset X/Y 滑杆联动定圆心；tool_specs 的 inputs 只能用 text|number|select|file 四种 kind，checkbox/color/ran — why: check_design 与 tool_specs 各被退回多次后才定形；后续轮次不要重选方向或重写控件映射。 (from run_8b547fbb-f98-design)
- 2026-12-27 · ToolSpec 验收用例的合法形状：inputs 仅 {id,kind,label}（kind 限 text|number|select|file），select 的 options 为 [{value,label}] 对，error 用例用 expectedState:"error" 加单条 contains，勿同时挂 equals；components 规格 validator 读的是 prose 里的文字（写 "slider"  — why: Circle Crop 设计轮 tool_specs 与 components 各被退回多次，按上述形状一次通过（check_design passes=true）。 (from run_7d19d1eb-430-design)
