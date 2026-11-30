# 可移植世界工程 v1

根对象只允许以下字段。不要输出 Markdown 围栏或 JSON 注释。完整原创示例为 assets/examples/zhechao.json，其余三个是最小功能样本；可从最接近的一个开始修改；样例不是必须复制的世界设定。

```json
{
  "format":"storyforge.world-atlas","version":1,"worldId":"my-world","revision":1,
  "name":"世界名称","brief":"作者本轮创意、范围与限制",
  "sources":[{"id":"brief","label":"作者要求","text":"原始要求"}],
  "sections":[{"key":"continentLayout","title":"自然地理","content":"世界设定正文","status":"proposal","sourceIds":["brief"]}],
  "map":{"width":1200,"height":700,"seed":"a-fixed-seed","features":[
    {"id":"mainland","kind":"land","name":"","rank":0,"points":[[80,80],[1100,70],[1120,620],[90,630]]},
    {"id":"town","kind":"city","name":"松渡镇","rank":0,"points":[[500,400]]}
  ]},
  "constraints":[],"assumptions":["大陆轮廓与距离为作者待确认的制图提议"]
}
```

设定章节按需使用 worldview-methods.json 的维度，也可增加适合作者题材的 key，不强迫所有世界具有神明或修炼等级。status 为 confirmed（作者给定或确认）、proposal（本次创作提议）、unknown（有意未知/资料不足）。引用 sourceIds 必须确实存在；无来源的新提议使用空数组，不伪造证据。

map.width/height 是 100～4096 整数，建议 1200×700。北向上，左上角为 [0,0]，全部坐标在图幅内。seed 是固定非空字符串，修改标签不换种子。可选 kmPerPixel 为作者确认的比例尺；缺少真实尺度时省略，不伪造测量。所有 features 有稳定、不重复的 id、kind、name（可空）、rank（0/1/2）及 points。

类型：land/realm/water 为至少三点的多边形，分别代表陆地、独立空间分区和真实水域孔洞；ridge 山脉、wood 森林、desert 荒漠、marsh 湿地使用线带或闭合区域；river/road/seaRoute/wall/border/province/passage/rift 为至少两点的线；city/fortress/region/sea/landmark 是单点。river 从源头到入海或入湖口；道路和河道通过共用端点表达关联。城镇、关隘必须在陆地或空间分区内。不要把多个位面排版当实际大陆相邻，不为资料未明确的地区编精确距离。

land/realm 的多边形名称只作数据标识；需要在图上显示大陆、岛屿或位面名称时，另加同名的 region 单点标签，放在合适的留白处。

每个地理布局仍是提议。重要关系写入 constraints：

```json
{"id":"north-pass","kind":"north-of","from":"pass","to":"town","status":"confirmed","sourceIds":["brief"]}
{"id":"town-road","kind":"connected","from":"town","to":"pass","via":"road-1","status":"confirmed","sourceIds":["brief"]}
{"id":"river-port","kind":"near","from":"town","to":"river-1","maxDistance":20,"status":"proposal","sourceIds":[]}
```

方向支持 north-of/south-of/east-of/west-of。connected 需要 via 指向 road/river/seaRoute/passage，两端点需落在该路径 12 制图单位内；复杂道路网分成可核对的连接段。near 的 maxDistance 是制图单位，不是公里。confirmed 冲突阻止落盘；proposal 冲突返回待核对警告。程序只验证已声明且可计算的关系，不能据此宣称全部地质、历史或原作语义都正确。

修改时先 validate 原 world.json 取得 hash。沿用 worldId、未修改要素和来源，revision 只加 1；迁移城镇时同时更新接入道路/河港关系。模型回复先写新候选文件，不能直接覆盖工程。revise 要求 --base-hash 与当前原稿一致，并显式 --accept；失败保留原稿，历史按内容哈希保存。
