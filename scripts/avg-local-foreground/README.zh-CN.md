# AVG 本地前景处理器

此可选的本地服务为已生成的 AVG 图像创建一份分割和 Alpha 抠图候选结果。它使用 Meta SAM 2.1 Hiera Tiny 和 PyMatting 的闭式 Alpha 估计。该服务没有 StoryForge 数据库或供应商凭据，不进行网络推理，也无权采用或发布结果。它只绑定到回环接口，只接受已配置的 StoryForge 本地来源，在单次请求期间仅在内存中保留一张图像，不保存图像字节，也不将其写入日志。

模型和 Python 环境位于仓库外的 `~/.local/share/storyforge/avg-local-foreground` 下。模型代码、检查点、Python 软件包以及模型输入和输出均不提交到仓库。锁定的来源和许可证记录见 `model-source.json`。启动时会校验检查点的 SHA-256。

## Setup

请在 Apple Silicon 或其他受支持的 CPU 或 MPS 主机上使用 Python 3.12。服务启动时不会获取代码或权重。

```sh
BASE="$HOME/.local/share/storyforge/avg-local-foreground"
mkdir -p "$BASE/models"
python3.12 -m venv "$BASE/venv"
"$BASE/venv/bin/python" -m pip install -r scripts/avg-local-foreground/requirements.txt
git clone https://github.com/facebookresearch/sam2.git "$BASE/sam2-source"
git -C "$BASE/sam2-source" fetch --depth 1 origin 2b90b9f5ceec907a1c18123530e92e794ad901a4
git -C "$BASE/sam2-source" checkout --detach 2b90b9f5ceec907a1c18123530e92e794ad901a4
SAM2_BUILD_CUDA=0 "$BASE/venv/bin/python" -m pip install -e "$BASE/sam2-source" --no-deps
curl --fail --location --output "$BASE/models/sam2.1_hiera_tiny.pt" \
  https://dl.fbaipublicfiles.com/segment_anything_2/092824/sam2.1_hiera_tiny.pt
shasum -a 256 "$BASE/models/sam2.1_hiera_tiny.pt"
```

导入 SAM 或 PyTorch 之前，服务会检查固定的 Git 提交、受版本控制的 `sam2/` 包和配置文件的字节内容，以及检查点的 SHA-256。请使用该提交的干净检出副本，并将可编辑安装指向同一个检出副本。如果 Python 从其他安装中解析到 SAM、SAM 已加载到进程中，或者受检的包中包含已修改的文件、多余文件或缓存文件，服务将无法启动。现有的 `__pycache__` 文件会保持原样；如有需要，请使用单独的干净检出副本。服务会将通过验证的包字节复制到进程专用的临时目录，并在整个运行期间从该快照读取 Python 模块和配置。服务既不读取也不生成 SAM 字节码缓存。能力查询和分割请求的响应都会报告通过验证的代码修订版本。预期的检查点摘要记录在 `model-source.json` 中。

固定的前景提取方案使用居中的人物框（宽度为图像宽度的 75%），并在 SAM 蒙版边缘设置四像素宽的未知区域，供 PyMatting 使用。该方案针对居中主体设计，不保证质量；置信度低或覆盖范围不合理的结果会被拒绝，每张 alpha 蒙版都仍是尚未采纳的候选，必须对照原图审核。

V4 在 `/v1` 保留原有的纯边界框方案。V5 使用 `/v2`，将仅使用边界框的结果与第二种提示的结果进行比较；第二种提示在边界框的基础上，在图像高度的 16%、40% 和 72% 处各添加一个水平居中的前景点。V5 记录全部六个蒙版，排除得分低于 0.75 或面积占比不在 10%–90% 范围内的蒙版，再选出面积最大的合格蒙版（面积相同时依次按得分和原始顺序决定）。抠图结果中 alpha ≥ 128 的区域也必须占图像的 10%–90%。这些检查可减少明显残缺的蒙版；背景复杂、主体偏离中心或采用特写构图的图像仍可能无法通过目视检查。多人图必须先拆成单人图。如果图像已有任何不完全不透明的像素，V5 会在模型推理前拒绝处理；请改用画布处理来保留原有边界，而不要对隐藏的 RGB 数据进行分割。

V6 是 `/v3` 上单独且需显式选择的处理方案，适用于明亮、稳定的中性背景上居中的单个不透明人物。它保留 V4/V5 的身份，使用相同的六个 SAM 候选项和固定的模型版本。源图像边缘各通道的中位数必须至少为 180，通道间最大差值不得超过 8。边缘 L∞ 偏差按最近秩法计算的 P99 必须不超过 10；允许的半径为 `max(8, 2*P99+4)`。从边缘出发，按四邻域对处于该半径内且通道间最大差值不超过 8 的像素进行泛洪填充。边缘样本至少有 95% 必须符合条件；完全由背景构成的源图像会被拒绝。即便封闭区域内的上衣颜色与背景相近，也不会仅因颜色匹配而被填充。

将连通的背景区域从所选蒙版中移除，并在尺寸限制为 640 像素的抠图三分图中将其标记为已知背景。如果移除量超过所选蒙版的 15%，则拒绝该操作。最终以源图分辨率输出的 Alpha 通道在同一连通区域内强制置零。浏览器独立计算源图 RGB 哈希、统计数据及精确的 0/1 泛洪蒙版哈希，与服务端的结果核对，并检查泛洪区域内每个像素解码后的 Alpha 值。解码器结果不一致、背景不稳定或改动幅度过大时，操作失败，不会改用其他模型或自动重试。即使数值检查通过，作者采纳前仍须检查头发、皮肤、衣物、孔洞和连续性。

## Run

完成设置后，从仓库根目录运行：

```sh
bash scripts/avg-local-foreground/start.sh
```

服务器使用 `127.0.0.1:5278`。默认情况下，它接受来自 `localhost` 或 `127.0.0.1` 上 StoryForge 本地端口 5196 和 1111 的请求。若要使用其他本地开发端口，请显式添加该端口对应的环回源；启动脚本会将这些选项转发给服务：

```sh
bash scripts/avg-local-foreground/start.sh --origin http://127.0.0.1:5206
```

每增加一个来源，都要再指定一次 `--origin`。仅接受规范形式的 `http://localhost:PORT` 和 `http://127.0.0.1:PORT` 来源；远程主机、HTTPS 来源、路径和凭据均不接受。设置 `AVG_SAM2_DEVICE=cpu` 可显式选择 CPU；默认在 MPS 可用时使用 MPS，否则使用 CPU。使用 MPS 时，会为不受支持的算子启用 PyTorch 文档中说明的 CPU 回退机制，回执会显示 `mps+cpu-fallback`。如果设备或模型加载失败，系统会报告错误，不会静默切换模型。

`GET /v1/capabilities` 报告已冻结的 V4 标识；`/v2/capabilities` 还锁定 V5 的提示词策略和准入门槛；`/v3/capabilities` 锁定 V6 的背景规则和抠图方法。对应的 `POST /v1/segment`、`/v2/segment` 和 `/v3/segment` 接收原样的图像字节及其哈希、MIME 类型、尺寸和一次性操作 ID，随后返回一个 RGBA PNG 候选图，并在响应头中提供模型、代码、检查点、源数据、提示词、Alpha 平面、像素和编码输出的哈希。V5/V6 记录全部六项候选观察结果及其确定性选择结果。V6 新增 `X-SF-Neutral-Background`。V5/V6 的合理性检查未通过时返回 HTTP 422。所有版本均拒绝重复使用的操作 ID；并发推理会被拒绝，不会排队或重复执行。

协议和来源身份测试使用合成模型和一次性 Git 检出副本。运行命令如下：

```sh
python3.12 -m unittest discover -s scripts/avg-local-foreground -p 'test_*.py'
```

协议测试不能证明视觉质量或商业水准。请在 AVG 预览中评估已接受的美术素材，并对照审查原图与候选图。
