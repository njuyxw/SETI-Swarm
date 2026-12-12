# 操作手册

在本目录用 Python 3.9+ 和 curl。代码中的 BAND、SOURCE、URL、HZ、UNIT 是占位参数，按实际选择替换。中间材料放在独立的本地研究目录。按问题选择方法，不要求每次运行所有脚本。

## 直接进入观测

- 自主搜索时先按仪器、可用带宽、时间覆盖和对照可得性确定样本。按游标或扫描清单记录看过和没看过的区间，允许在无目录事件的位置搜索。定义检出阈值、试验次数、留出集和对照。若择优展示，保留全部检验分母。使用本地注入回收时只估计灵敏度，不能当成真实观测或第三方验证。
- 运行 `python3 archive.py SOURCE --project GBT > on.json`。它查一个公开 HDF5 结果页，另查实际参考方向。名称可能为 SOURCE_OFF，也可能为其他目标。按天区坐标、时间和仪器确认，不能凭后缀认定。另有 Parkes 或 all 选项。结果空时检查网页分页、别名、格式和其他来源。文件名中的秒数与实际时间可能有偏差，以头部为准。不同产品共享一次扫描时计一次。
- 频谱工具在本地 Python 环境另需 numpy、h5py 和相应解码库，bitshuffle 文件可用 hdf5plugin。运行 `python3 spectrum.py URL --mib 1` 先看头部。支持可信的本地 HDF5 文件和 bldata.berkeley.edu 直链，单波束 data 数组按 [时间,1,频率] 读取。先确认 fch1、foff（MHz，有符号）、tsamp（秒）、tstart（MJD）、坐标单位、产品类型和 shape。中心频率相同不保证覆盖或分辨率相同。
- `python3 spectrum.py URL --hz HZ --radius 512 --times 0 1 --mib 8 --cache ranges --out pilot.npz > pilot.json` 先读首个积分，必要时指定多个整数 Hz。times 左闭右开，省略则取全部时间。radius 单位是通道。压缩块可远大于窗口，按实际分块估算，扩展到多积分、多个 ON/OFF 时逐次扣减用户总预算。mib 限制单次调用申请的 HTTP 正文，头部另计。要求 206、范围和 ETag 一致。较大块分为最多 384 KiB 的请求，超时后用原命令和 --cache 重试可复用已完成分段。缓存仅供同一受信工作目录复用。存档具体请求区间及其 SHA-256，不能代替整文件校验。网络或解码失败须记录，禁止无上限回退成整包下载。
- 用 `numpy.load(path, allow_pickle=False)` 读取 power_HZ、hz_HZ、可选 mask_HZ 和 metadata。核实掩码语义，屏蔽无效数值与坏通道，保留有效覆盖。按头部计算每个积分的时间与频率坐标，核对频率参考系。检验漂移假设时按每个时间点预测的轨迹取带内功率，与避开轨迹且同宽的邻带及参考扫描比较。计入漂移展宽、通道宽度、频率舍入及时间零点不确定度。比较固定频率、随时间漂移和间歇干扰等解释，按同样的搜索自由度处理对照。改变背景窗、轨迹宽度、时间切分并留出整次扫描验证。跨扫描不默认线性漂移外推成立。不能用一个像素或单次未检出作归因。
- 可用 `python3 measure.py ON.npz OFF.npz --hz HZ --drift RATE --radius 2 5 --step 32 --pairs 10` 检验指定轨迹。参考时刻默认取首文件扫描开始，RATE 单位 Hz/s，独立试算零漂移。按积分中心选最近通道，用轨迹内平均功率除以平移轨迹平均功率的中位数。仅使用全部对照均有效的时间点，假定 mask 非零表示无效。半宽和步长以通道计，依据漂移展宽和背景选择，先核对掩码语义。输出对照计数只作描述，非检出概率或论文 SNR。单点和跨扫描外推不能确认漂移。
- 无法获取实测时优先找更小的实测产品。可先做异日对照、方法检出盲区或复用排查，明确这些不能代替缺失的实测。没有任何带宽预算时使用现有文件。报告中区分未测、未覆盖、低于检出限和假设被否定。

## 从 BL 三张冻结表进入

```sh
python3 agent.py sources
python3 agent.py fetch --band BAND --out data.csv
python3 agent.py profile --band BAND --csv data.csv
python3 deep.py expand --band BAND --csv data.csv > members.jsonl
python3 deep.py trace --band BAND --csv data.csv --source SOURCE > trace.json
python3 checkpoint.py init checkpoint.json --trace trace.json
```

BAND 选 L、S、P。inspect 支持全表或按 Source 读取原组。expand 校验冻结表、逐组核对 Nevent，按数组顺序输出原组编号和从 0 起算的成员序号。trace 可重复 --source，省略代表全表。它排除同名或同 MJD 整日，统计最近成员、不同日期数、同漂移符号日期数、对称偏移窗计数及中位数。默认 --widths 100 1000 10000 是半宽 Hz，--step 25000 --pairs 10 是偏移步长和两侧各取的对照数。根据分辨率和背景变化预定参数，复跑更换参数后的敏感性。核对别名、频带边缘、曝光、漂移量化、日期相关性与局部非平稳性。这里的其他目标不等于 OFF。偏移窗并非独立试验，不提供 p 值。缺行不能解释为零功率。原始筛选表只能回答筛选后的条件问题。

## 本地进度

- 有 trace 时按上方初始化。其他研究用 `python3 checkpoint.py init checkpoint.json --unit UNIT`，重复 --unit 列出实际单元。已有文件直接继续。写入 question、prediction、alternative、sampling。每轮更新。保留自写分析脚本、输入版本和参数，供独立重算。
- tests 下 control 填匹配对照，sensitivity 填改变分析条件的重算，measurement 填直接测量，fallback 填受阻时实际执行的替代检验。每项填 method、result（含数值与分母）、artifact（相对进度文件目录的非空结果文件）及 sha256（`python3 checkpoint.py hash FILE`）。不得把查到档案等同于读过实测。只研究目录统计时可用原始成员直接检验限定的统计问题，不能推断天体来源。
- branches 各项写 reason、test（对应 tests 的键）和 status。open 为未决，bounded 为已给出有检出限的约束，rejected 为指定假设被反证，replicated 为指定测量已复现。复现须说明是不是独立观测。最后填写 limitations、decision。阶段性中断需记录 blocker、budget_used 与 next。
- `python3 checkpoint.py check checkpoint.json` 返回 continue 或 paused 时退出码 2，表示还有缺口。ready_for_review 只说明本地材料形式完整。检查器不能判断结果真伪或是否值得发布。不要为通过检查虚填。只向用户交付工作目录，网站仅按 SKILL.md 导入研究材料。
