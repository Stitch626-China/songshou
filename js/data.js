'use strict';
const DAY_MS = 86400000;
  const COLD_DAYS = 30;
  const LS = { bm: 'songshou.bm.v1', boxes: 'songshou.boxes.v1', prefs: 'songshou.prefs.v1' };

  /* ================= 数据：三个「人间真实」卡包 ================= */
const PACKS = [
    {
      id: 'dev',
      name: '程序员收藏夹',
      desc: 'Java、后端、全栈和 AI 混在同一个收藏夹里，很多条目不知道该归哪一类。',
      stacks: [
        {
          note: '这组内容是各类大模型与开发工具的汇总页，主题高度重合。',
          items: [
            { title: '主流大模型上下文窗口与价格对比（2025 年 11 月整理）', source: 'github.com', year: 2025, tags: ['AI', '工具'] },
            { title: '本地运行开源模型的几种方案对比：Ollama、vLLM 与 llama.cpp', source: 'zhihu.com', year: 2024, tags: ['AI', '后端', '工具'] },
            { title: 'Cursor、Windsurf 与 Claude Code 使用三个月后的工作流记录', source: 'mp.weixin.qq.com', year: 2025, tags: ['AI', '全栈', '工具'] },
            { title: '大模型结构化输出实践：JSON Schema 约束解码的边界情况', source: 'juejin.cn', year: 2025, tags: ['AI', '后端'] },
            { title: 'MCP 协议读源码笔记：工具描述与上下文占用到底怎么算', source: 'github.com', year: 2025, tags: ['AI', '后端', '全栈'] },
            { title: 'Embedding 模型选型：中文检索场景下几个开源模型的实测分数', source: 'huggingface.co', year: 2024, tags: ['AI', '算法'] },
            { title: 'Prompt Caching 与 KV Cache 是什么关系：一篇讲清楚的笔记', source: 'juejin.cn', year: 2024, tags: ['AI', '后端'] },
            { title: '内部技术分享 Slides：我们团队引入 AI 编程助手半年后的代码评审变化', source: 'docs.google.com', year: 2025, tags: ['AI', '团队', '工具'] }
          ]
        },
        {
          note: '这组围绕 Java 与 JVM 底层原理，年份跨度较大。',
          items: [
            { title: 'JVM 对象内存布局与指针压缩：JOL 实测记录', source: 'juejin.cn', year: 2021, tags: ['Java', '后端'] },
            { title: 'Java 并发包里的 AQS：用一个可重入锁例子从头推一遍', source: 'cnblogs.com', year: 2020, tags: ['Java', '后端'] },
            { title: 'ZGC 分代收集上线前的注意事项（生产环境灰度记录）', source: 'csdn.net', year: 2024, tags: ['Java', '后端', '运维'] },
            { title: 'Java 21 虚拟线程在生产环境使用的三个限制条件', source: 'juejin.cn', year: 2024, tags: ['Java', '后端', '架构'] },
            { title: '《Java 并发编程的艺术》第 4 章读书笔记：volatile 与内存屏障', source: 'yuque.com', year: 2020, tags: ['Java', '后端', '读书'] },
            { title: '一次线上 OOM 排查：Metaspace 增长过快与动态代理类缓存', source: 'csdn.net', year: 2022, tags: ['Java', '运维', '后端'] },
            { title: 'GraalVM Native Image 编译 Spring Boot 应用的实际构建时间测试', source: 'github.com', year: 2023, tags: ['Java', '后端', '工具'] },
            { title: 'Java 序列化与反序列化安全边界：从一次依赖升级说起', source: 'segmentfault.com', year: 2021, tags: ['Java', '后端', '安全'] }
          ]
        },
        {
          note: '这组既像后端又像前端，横跨了 Spring、React 与部署。',
          items: [
            { title: 'Spring Boot 3 与 Spring AI 集成：流式接口返回中断后的资源回收', source: 'juejin.cn', year: 2024, tags: ['AI', 'Java', '后端'] },
            { title: 'Spring AI 与 LangChain4j 对比笔记：团队内部选型讨论纪要', source: 'yuque.com', year: 2025, tags: ['AI', 'Java', '后端', '全栈'] },
            { title: '前后端分离项目的会话认证：Cookie、JWT 与 BFF 模式怎么选', source: 'zhihu.com', year: 2022, tags: ['后端', '前端', '全栈'] },
            { title: 'Next.js Route Handler 与 Java 微服务之间的鉴权传递方案', source: 'juejin.cn', year: 2024, tags: ['全栈', '前端', 'Java', '后端'] },
            { title: '用 React Server Components 改造后台管理系统的成本评估', source: 'mp.weixin.qq.com', year: 2024, tags: ['前端', '全栈'] },
            { title: '从单体拆出第一个微服务的边界划分：DDD 落地讨论记录', source: 'infoq.cn', year: 2021, tags: ['后端', '架构', 'Java'] },
            { title: 'Spring Modulith 试用报告：不想上微服务时的折中方案', source: 'spring.io', year: 2024, tags: ['Java', '后端', '架构'] },
            { title: 'GraphQL 与 REST 在复杂筛选场景下的接口设计对比', source: 'graphql.org', year: 2023, tags: ['后端', '前端', '全栈'] }
          ]
        },
        {
          note: '这组是数据库与中间件相关文章，收藏时间偏早。',
          items: [
            { title: 'PostgreSQL 执行计划里 Seq Scan 突然变多的几种典型原因', source: 'postgresql.org', year: 2020, tags: ['数据库', '后端'] },
            { title: 'MySQL InnoDB 间隙锁与死锁日志分析：一次线上工单复盘', source: 'csdn.net', year: 2021, tags: ['数据库', '后端', 'Java'] },
            { title: 'Redis 大 Key 热 Key 治理实践：监控指标先于拆分策略', source: 'juejin.cn', year: 2022, tags: ['数据库', '后端', '运维'] },
            { title: 'Kafka 消费者堆积时的排查顺序：从分区分配到下游耗时', source: 'confluent.io', year: 2021, tags: ['中间件', '后端'] },
            { title: 'Elasticsearch 深分页为什么慢：search_after 使用中的排序一致性问题', source: 'elastic.co', year: 2022, tags: ['数据库', '后端'] },
            { title: '分库分表一年后回头看：哪些表其实一开始就不该拆', source: 'zhihu.com', year: 2023, tags: ['数据库', '后端', '架构'] },
            { title: '分布式事务选型笔记：TCC、Saga 与本地消息表的适用边界', source: 'yuque.com', year: 2021, tags: ['后端', '架构'] },
            { title: 'ClickHouse 与 Doris 在运营报表场景下的查询延迟对比', source: 'mp.weixin.qq.com', year: 2024, tags: ['数据库', '数据', '后端'] }
          ]
        },
        {
          note: '这组是收藏多年的基础书单与经典长文。',
          items: [
            { title: '《Designing Data-Intensive Applications》第 5 章笔记：复制与一致性', source: 'github.com', year: 2019, tags: ['读书', '后端', '架构'] },
            { title: 'Google SRE 复盘模板中文译版：如何写一份不带指责的 Postmortem', source: 'sre.google', year: 2020, tags: ['运维', '团队', '后端'] },
            { title: 'Unix 设计哲学重读：简单工具组合为什么仍然有效', source: 'catb.org', year: 2019, tags: ['读书', '架构', '后端'] },
            { title: '《重构》第二版第 6 章目录整理：函数提炼的六种手法', source: 'martinfowler.com', year: 2021, tags: ['读书', '后端', 'Java'] },
            { title: 'A Philosophy of Software Design 读书笔记：深模块与浅模块', source: 'notion.so', year: 2022, tags: ['读书', '架构', '全栈'] },
            { title: 'CAP 定理十二年后再读：人们最常误解的 P 到底是什么', source: 'blog.cleancoder.com', year: 2019, tags: ['架构', '后端', '读书'] },
            { title: '从 0 写一个极简 Raft：导师给的伪代码与状态机图', source: 'github.com', year: 2021, tags: ['算法', '后端', '学习'] },
            { title: '关于命名这件事：一些读起来不费劲的变量命名约定', source: 'martinfowler.com', year: 2022, tags: ['编程习惯', '全栈', '后端'] }
          ]
        },
        {
          note: '这组是算法与计算机基础课程资料，标签也容易跨类。',
          items: [
            { title: 'LeetCode 滑动窗口题型归类：固定窗口与不定长窗口的模板差异', source: 'leetcode.cn', year: 2021, tags: ['算法', 'Java', '后端'] },
            { title: 'CSAPP 第 3 章汇编笔记：x86-64 栈帧与函数调用约定', source: 'cs.cmu.edu', year: 2020, tags: ['计算机基础', '学习', '后端'] },
            { title: 'MIT 6.824 分布式系统 2024 课程主页与 Lab 说明', source: 'pdos.csail.mit.edu', year: 2024, tags: ['课程', '后端', '学习'] },
            { title: '时间复杂度分析中的摊还分析：动态数组扩容成本怎么算', source: 'oi-wiki.org', year: 2021, tags: ['算法', '计算机基础'] },
            { title: '动态规划入门误区：先写状态转移还是先想最优子结构', source: 'zhihu.com', year: 2022, tags: ['算法', '学习'] },
            { title: 'B+ 树与 LSM 树的写入放大对比：图解存储引擎底层', source: 'juejin.cn', year: 2023, tags: ['数据库', '算法', '后端'] },
            { title: '一致性哈希在缓存分片中的应用：虚拟节点数量怎么取', source: 'cnblogs.com', year: 2021, tags: ['算法', '后端', '架构'] },
            { title: '操作系统课程实验：xv6 用户态与内核态切换跟踪记录', source: 'pdos.csail.mit.edu', year: 2023, tags: ['课程', '计算机基础', '学习'] }
          ]
        },
        {
          note: '这组是前端工程化与全栈部署相关内容。',
          items: [
            { title: 'Vite 与 Turbopack 冷启动时间对比：中型 monorepo 实测', source: 'juejin.cn', year: 2024, tags: ['前端', '工具', '全栈'] },
            { title: 'TypeScript 5.5 新特性速记：类型推断谓词的实际用处', source: 'devblogs.microsoft.com', year: 2024, tags: ['前端', '全栈'] },
            { title: 'Docker 多阶段构建优化前端镜像体积：从 1.2G 减到 80M', source: 'docker.com', year: 2023, tags: ['运维', '前端', '全栈'] },
            { title: 'Nginx 反向代理 SSE 流式响应时的缓冲关闭配置', source: 'nginx.org', year: 2024, tags: ['运维', '后端', '全栈'] },
            { title: 'Monorepo 依赖边界检查：用 ESLint 限制跨包深层引用', source: 'github.com', year: 2023, tags: ['前端', '工程化', '全栈'] },
            { title: 'Tailwind CSS 项目半年后：样式复用到底是抽组件还是抽类名', source: 'zhihu.com', year: 2023, tags: ['前端', '全栈'] },
            { title: 'pnpm workspace 与 npm workspaces 在 CI 缓存上的差异', source: 'pnpm.io', year: 2023, tags: ['前端', '工程化', '工具'] },
            { title: 'Web 性能指标 INP 替换 FID 后，我们的按钮点击延迟变了吗', source: 'web.dev', year: 2024, tags: ['前端', '全栈', '数据'] }
          ]
        },
        {
          note: '这组是 AI 应用工程化与模型微调资料。',
          items: [
            { title: 'RAG 检索效果评估：Recall@K 与人工标注集怎么建', source: 'github.com', year: 2024, tags: ['AI', '算法', '数据'] },
            { title: 'LoRA 微调参数量与显存估算表（7B / 14B / 32B 模型）', source: 'huggingface.co', year: 2024, tags: ['AI', '算法'] },
            { title: '大模型幻觉率测试集设计：让模型学会回答“我不知道”', source: 'arxiv.org', year: 2025, tags: ['AI', '算法'] },
            { title: '企业知识库文档切片策略：按标题层级切还是按语义切', source: 'mp.weixin.qq.com', year: 2024, tags: ['AI', '后端'] },
            { title: '多智能体框架试用两周：什么时候其实一个循环加工具就够了', source: 'zhihu.com', year: 2025, tags: ['AI', '后端', '架构'] },
            { title: 'vLLM PagedAttention 原理解析：显存碎片是怎么被管起来的', source: 'vllm.ai', year: 2024, tags: ['AI', '后端'] },
            { title: '模型量化 GGUF Q4_K_M 与 Q8_0 在代码任务上的准确率差异', source: 'github.com', year: 2025, tags: ['AI', '数据', '算法'] },
            { title: 'LangGraph 状态图笔记：中断恢复与人工介入节点设计', source: 'langchain.com', year: 2025, tags: ['AI', '后端', 'Python'] }
          ]
        }
      ]
    },
    {
      id: 'study',
      name: '学习与课程',
      desc: '公开课、语言、阅读与技能练习资料，记录了许多曾经打算开始的计划。',
      stacks: [
        {
          note: '这组是英语与语言学习资料，方法类文章占多数。',
          items: [
            { title: '《新概念英语》第三册课文精听笔记：前 20 课连读标注', source: 'bilibili.com', year: 2021, tags: ['英语', '学习'] },
            { title: '学术英语写作中的衔接词分类整理（剑桥语料库版）', source: 'cambridge.org', year: 2022, tags: ['英语', '学习', '读书'] },
            { title: 'Anki 记忆卡制卡规范：什么内容适合做间隔重复', source: 'faqs.ankiweb.net', year: 2021, tags: ['学习方法', '工具'] },
            { title: '日语 N2 语法辨析笔记：ばかり、だばかり与だけ的区别', source: 'note.com', year: 2020, tags: ['日语', '学习'] },
            { title: '英语播客精听记录：Science Vs 第一季词汇表', source: 'spotify.com', year: 2023, tags: ['英语', '听力', '学习'] },
            { title: '《English Grammar in Use》目录自测表（中级蓝皮书）', source: 'cambridge.org', year: 2021, tags: ['英语', '学习'] },
            { title: '影子跟读材料筛选标准：语速在每分钟多少词最合适', source: 'zhihu.com', year: 2022, tags: ['英语', '方法', '学习'] },
            { title: '法语语音规则整理：联诵与省音的常见情况', source: 'frenchtogether.com', year: 2020, tags: ['法语', '学习'] }
          ]
        },
        {
          note: '这组是认知科学与心理学方向的阅读资料。',
          items: [
            { title: '《思考，快与慢》读书笔记：系统 1 与系统 2 的常见偏差列表', source: 'douban.com', year: 2020, tags: ['心理学', '读书'] },
            { title: '《动机心理学》第三章摘录：内在动机被外在奖励削弱的情况', source: 'notion.so', year: 2022, tags: ['心理学', '读书', '学习'] },
            { title: '认知负荷理论在教育设计中的应用：外在认知负荷怎么减', source: 'eduplace.com', year: 2021, tags: ['心理学', '学习'] },
            { title: '刻意练习的适用边界：为什么不是所有领域都有成熟训练法', source: 'zhihu.com', year: 2022, tags: ['学习方法', '读书'] },
            { title: '《上瘾》与《行为设计学》对比阅读：习惯回路的四个环节', source: 'mp.weixin.qq.com', year: 2021, tags: ['心理学', '读书'] },
            { title: '组织行为学公开课讲义：群体决策中的信息级联现象', source: 'coursera.org', year: 2023, tags: ['课程', '心理学'] },
            { title: '《心流》第 4 章摘记：挑战与技能平衡曲线图', source: 'douban.com', year: 2020, tags: ['读书', '心理学'] },
            { title: '伯恩斯焦虑自助量表使用说明（非诊断用途）', source: 'feelinggood.com', year: 2022, tags: ['心理健康', '实用'] }
          ]
        },
        {
          note: '这组是效率工具与工作方法类笔记。',
          items: [
            { title: 'GTD 实践两年后的简化流程：收集箱每天清零的现实做法', source: 'gettingthingsdone.com', year: 2021, tags: ['效率', '方法'] },
            { title: 'PARA 分类法笔记：Projects 与 Areas 边界模糊时怎么处理', source: 'fortelabs.com', year: 2022, tags: ['效率', '方法', '工具'] },
            { title: 'Obsidian 插件配置备份与同步方案（多设备实测）', source: 'obsidian.md', year: 2023, tags: ['工具', '效率'] },
            { title: '番茄工作法为什么不适合深度编码：一次两周实验记录', source: 'mp.weixin.qq.com', year: 2022, tags: ['效率', '方法'] },
            { title: 'Notion 数据库关系型设计：避免把看板当成唯一视图', source: 'notion.so', year: 2023, tags: ['工具', '效率'] },
            { title: '卡片盒笔记法的三条规则：原子化、用自己的话、建立链接', source: 'zhuanlan.zhihu.com', year: 2021, tags: ['学习方法', '效率'] },
            { title: '周报写作模板：从流水账改成决策与风险同步', source: 'yuque.com', year: 2023, tags: ['职场', '方法'] },
            { title: '如何开一个 30 分钟能结束的例会：议程时间盒模板', source: 'atlassian.com', year: 2022, tags: ['团队', '效率'] }
          ]
        },
        {
          note: '这组是乐器、绘画与摄影等兴趣课程资料。',
          items: [
            { title: '成人钢琴入门：哈农练习曲前 5 条的慢练节拍器速度表', source: 'bilibili.com', year: 2021, tags: ['音乐', '兴趣', '学习'] },
            { title: '乐理基础笔记：五线谱升降号与大调音阶推算', source: 'musictheory.net', year: 2020, tags: ['音乐', '学习'] },
            { title: '民谣吉他指弹入门：C 调常用和弦转换的练习顺序', source: 'bilibili.com', year: 2022, tags: ['音乐', '兴趣'] },
            { title: '素描几何体结构笔记：球体切面与明暗交界线的关系', source: 'proko.com', year: 2022, tags: ['绘画', '兴趣'] },
            { title: 'Procreate 笔刷压感设置参考：水彩质感模拟参数截图', source: 'procreate.com', year: 2023, tags: ['绘画', '工具'] },
            { title: '胶片模拟曲线对比：Portra 400 与 Ultramax 400 人像肤色样片', source: 'kodak.com', year: 2021, tags: ['摄影', '兴趣'] },
            { title: 'Lightroom 基础调色顺序：先校正白平衡还是先拉曝光', source: 'adobe.com', year: 2022, tags: ['摄影', '工具'] },
            { title: '长笛指法表与呼吸位置标记练习谱', source: 'imslp.org', year: 2021, tags: ['音乐', '兴趣'] }
          ]
        },
        {
          note: '这组是系统课程存档，课程时长普遍较长。',
          items: [
            { title: 'CS50x 哈佛大学计算机导论课程主页（2024 版作业说明）', source: 'cs50.harvard.edu', year: 2024, tags: ['课程', '计算机基础', '学习'] },
            { title: 'MIT 6.006 算法导论讲义与习题解答目录', source: 'ocw.mit.edu', year: 2020, tags: ['课程', '算法', '学习'] },
            { title: 'Coursera 机器学习专项课程 1：监督学习笔记（吴恩达新版）', source: 'coursera.org', year: 2022, tags: ['AI', '课程', '学习'] },
            { title: '可汗学院微积分先导课程练习记录', source: 'khanacademy.org', year: 2021, tags: ['数学', '课程', '学习'] },
            { title: 'Stanford CS229 课程讲义 PDF（线性回归与广义线性模型部分）', source: 'cs229.stanford.edu', year: 2020, tags: ['AI', '数学', '课程'] },
            { title: 'CMU 15-445 数据库系统课程主页（2023 秋季课件）', source: 'cs.cmu.edu', year: 2023, tags: ['数据库', '课程', '后端'] },
            { title: 'Python 数据科学手册在线版：Pandas 分组聚合章节', source: 'jakevdp.github.io', year: 2022, tags: ['Python', '数据', '学习'] },
            { title: '北京大学《中国哲学史》公开课课程大纲与参考书目', source: 'icourse163.org', year: 2021, tags: ['哲学', '课程', '读书'] }
          ]
        },
        {
          note: '这组与编程技能提升和证书考试有关。',
          items: [
            { title: '软件设计师（软考中级）下午题历年真题考点分布（2019–2024）', source: 'ruankao.org.cn', year: 2024, tags: ['考试', '后端', '学习'] },
            { title: '系统架构设计师论文写作框架：如何写真实的项目背景段落', source: 'csdn.net', year: 2023, tags: ['考试', '架构', '学习'] },
            { title: 'CKA 认证考试环境注意事项与核心命令速查', source: 'kubernetes.io', year: 2023, tags: ['考试', '运维', '后端'] },
            { title: 'AWS SAA 认证学习笔记：VPC 子网路由表与 NAT 网关配置流程', source: 'aws.amazon.com', year: 2022, tags: ['考试', '运维', '后端'] },
            { title: '《Effective Java》第 3 版条目速查目录（中英文对照）', source: 'github.com', year: 2021, tags: ['Java', '读书', '后端'] },
            { title: 'Python typing 模块完整类型标注示例：从 Callable 到 TypeGuard', source: 'docs.python.org', year: 2024, tags: ['Python', '后端', '学习'] },
            { title: 'Go 语言圣经（The Go Programming Language）第 7 章接口笔记', source: 'gopl.io', year: 2021, tags: ['Go', '后端', '读书'] },
            { title: 'Rustlings 练习进度记录：lifetimes 部分卡住的三个例子', source: 'github.com', year: 2024, tags: ['Rust', '学习', '后端'] }
          ]
        },
        {
          note: '这组是写作、表达与思维模型类收藏。',
          items: [
            { title: '金字塔原理读书笔记：结论先行在汇报邮件里的真实写法', source: 'mp.weixin.qq.com', year: 2021, tags: ['写作', '职场', '读书'] },
            { title: '如何写一篇不让人反感的技术博客：标题与开头修改前后对比', source: 'juejin.cn', year: 2023, tags: ['写作', '方法'] },
            { title: 'Storytelling with Data 读书笔记：去掉图表里的视觉噪音', source: 'storytellingwithdata.com', year: 2022, tags: ['数据', '读书', '表达'] },
            { title: '辩论与说服中的认知偏误清单：稻草人谬误的三种变体', source: 'yourlogicalfallacyis.com', year: 2020, tags: ['思维', '表达', '读书'] },
            { title: '公文写作常用规范用语对照表（通知、函、纪要）', source: 'gov.cn', year: 2022, tags: ['写作', '实用', '职场'] },
            { title: '脱口秀结构拆解笔记：预期违背与铺垫怎么写（纯技术角度）', source: 'bilibili.com', year: 2023, tags: ['写作', '兴趣'] },
            { title: '《风格的要素》英文原版精简摘抄（The Elements of Style）', source: 'gutenberg.org', year: 2020, tags: ['英语', '写作', '读书'] },
            { title: '纳博科夫谈文学课讲稿摘译：好读者与好作家的品质', source: 'douban.com', year: 2022, tags: ['文学', '读书'] }
          ]
        },
        {
          note: '这组是读书笔记与画线导出记录。',
          items: [
            { title: '《置身事内》读书笔记：地方政府事权与财政支出的逻辑', source: 'weread.qq.com', year: 2022, tags: ['经济', '读书'] },
            { title: '《人类简史》划线导出（第 2–6 章，共 84 条标注）', source: 'weread.qq.com', year: 2020, tags: ['历史', '读书'] },
            { title: '《枪炮、病菌与钢铁》前言与第 1 章阅读摘记', source: 'douban.com', year: 2021, tags: ['历史', '读书'] },
            { title: '《万历十五年》人物关系表：张居正与海瑞的时间线', source: 'zhihu.com', year: 2020, tags: ['历史', '读书'] },
            { title: '《乡土中国》差序格局概念摘录（原文段落对比）', source: 'weread.qq.com', year: 2022, tags: ['社会学', '读书'] },
            { title: '《穷查理宝典》人类误判心理学 25 条清单', source: 'notion.so', year: 2021, tags: ['心理学', '投资', '读书'] },
            { title: '《漫步华尔街》指数定投章节笔记：费用率对复利的影响计算', source: 'weread.qq.com', year: 2023, tags: ['投资', '理财', '读书'] },
            { title: '《设计中的设计》读书笔记：原研哉谈“空”与日常', source: 'douban.com', year: 2021, tags: ['设计', '读书', '审美'] }
          ]
        }
      ]
    },
    {
      id: 'life',
      name: '生活与灵感',
      desc: '菜谱、旅行、居住和日常实用信息，很多人在收藏夹里都会存的一类内容。',
      stacks: [
        {
          note: '这组是健身与居家运动跟练视频。',
          items: [
            { title: '帕梅拉 12 分钟中等强度腹部训练（无器械跟练版）', source: 'bilibili.com', year: 2022, tags: ['健身', '运动'] },
            { title: '康复科医生讲解：久坐人群髂腰肌拉伸的三个正确角度', source: 'zhihu.com', year: 2023, tags: ['健康', '健身'] },
            { title: '居家徒手引体向上替代动作：弹力带高位下拉动作要点', source: 'bilibili.com', year: 2022, tags: ['健身', '运动'] },
            { title: '跑步配速 6 分配速呼吸节奏：三步一吸两步一呼实测感受', source: 'keep.com', year: 2021, tags: ['跑步', '健身'] },
            { title: '泡沫轴放松筋膜顺序图解（小腿、髂胫束、上背部）', source: 'xiaohongshu.com', year: 2023, tags: ['健康', '健身'] },
            { title: '凯格尔运动正确发力位置说明（泌尿科科普文章）', source: 'mayoclinic.org', year: 2021, tags: ['健康', '实用'] },
            { title: '跳绳入门保护膝盖指南：鞋子缓震与落地姿势要点', source: 'bilibili.com', year: 2022, tags: ['健身', '运动'] },
            { title: '办公室每 50 分钟一次的颈椎活动操（图文版）', source: 'mp.weixin.qq.com', year: 2023, tags: ['健康', '职场'] }
          ]
        },
        {
          note: '这组是国内城市与西北旅行攻略。',
          items: [
            { title: '伊犁河谷夏季 8 天环线自驾路线（独库公路北段通行笔记）', source: 'mafengwo.cn', year: 2023, tags: ['旅行', '国内'] },
            { title: '景德镇周末两日陶艺体验与市集时间表（陶溪川与乐天集市）', source: 'xiaohongshu.com', year: 2024, tags: ['旅行', '国内'] },
            { title: '泉州古城步行路线：开元寺、西街到蟳埔村的公交与步行距离', source: 'zhihu.com', year: 2024, tags: ['旅行', '国内'] },
            { title: '川西格聂南线路况记录：非铺装路面轿车通行条件说明', source: 'mafengwo.cn', year: 2023, tags: ['旅行', '自驾'] },
            { title: '厦门沙坡尾与鼓浪屿非节假日船票预约流程截图', source: 'xm.gov.cn', year: 2023, tags: ['旅行', '国内'] },
            { title: '贵州黔东南侗寨住宿清单：肇兴与堂安梯田民宿对比', source: 'xiaohongshu.com', year: 2023, tags: ['旅行', '住宿'] },
            { title: '敦煌莫高窟门票类型说明（正常票与应急票参观窟区差异）', source: 'dha.ac.cn', year: 2023, tags: ['旅行', '国内'] },
            { title: '东北冬季长白山与延吉五日行程交通衔接表', source: 'mafengwo.cn', year: 2022, tags: ['旅行', '国内'] }
          ]
        },
        {
          note: '这组是出境游与博物馆参观信息。',
          items: [
            { title: '京都喫茶店地图：七家仍然使用虹吸壶冲煮的老店地址与营业时间', source: 'tabelog.com', year: 2023, tags: ['旅行', '咖啡', '日本'] },
            { title: '东京国立博物馆与国立新美术馆常设展闭馆日速查', source: 'tnm.jp', year: 2023, tags: ['旅行', '博物馆'] },
            { title: '关西机场到京都站交通对比：Haruka 特急与利木津巴士时间表', source: 'westjr.co.jp', year: 2023, tags: ['旅行', '交通'] },
            { title: '巴黎博物馆通票（Paris Museum Pass）预约时段规则说明', source: 'parismuseumpass.fr', year: 2022, tags: ['旅行', '博物馆'] },
            { title: '冰岛一号环岛公路租车保险条款翻译（碎石险与沙尘险）', source: 'visiticeland.com', year: 2022, tags: ['旅行', '自驾'] },
            { title: '新加坡地铁 EZ-Link 与信用卡直接进站适用卡种说明', source: 'ezlink.com.sg', year: 2023, tags: ['旅行', '交通'] },
            { title: '申根签证行程单合理性的使馆常见审核要点', source: 'vfs.global', year: 2023, tags: ['旅行', '签证'] },
            { title: '越南河内到下龙湾一日游码头乘船注意事项', source: 'tripadvisor.com', year: 2022, tags: ['旅行', '东南亚'] }
          ]
        },
        {
          note: '这组是家庭烹饪实验与菜谱记录。',
          items: [
            { title: '电饭煲低温慢煮牛腩实验记录（65℃ / 4 小时口感对比）', source: 'douguo.com', year: 2022, tags: ['菜谱', '美食'] },
            { title: '手冲咖啡粉水比调整笔记：1:15 与 1:16 在耶加雪菲上的酸质差异', source: 'notes.coffee', year: 2023, tags: ['咖啡', '生活'] },
            { title: '家庭烤箱酸面包（Sourdough）含水量 70% 折叠时间表', source: 'kingarthurbaking.com', year: 2022, tags: ['烘焙', '菜谱'] },
            { title: '潮汕卤鹅家庭卤料包配比（南姜、八角、桂皮克数记录）', source: 'xiachufang.com', year: 2021, tags: ['菜谱', '美食'] },
            { title: '铸铁锅开锅与日常保养方法（不破坏油膜的清洗步骤）', source: 'lodgecastiron.com', year: 2021, tags: ['厨具', '生活'] },
            { title: '三种挂耳咖啡在办公室的冲泡水温对比记录', source: 'xiaohongshu.com', year: 2023, tags: ['咖啡', '生活'] },
            { title: '味噌汤出汁（Dashi）昆布与木鱼花比例及水温控制', source: 'justonecookbook.com', year: 2022, tags: ['菜谱', '料理'] },
            { title: '冷冻葱花与冷冻蒜末保存两周后的风味变化实测', source: 'smzdm.com', year: 2023, tags: ['厨房', '生活'] }
          ]
        },
        {
          note: '这组是家居收纳与软装灵感收藏。',
          items: [
            { title: '厨房台面为什么永远收不干净：动线比收纳盒更重要的原因', source: 'zhihu.com', year: 2022, tags: ['家居', '收纳'] },
            { title: '小户型玄关落尘区设计尺寸：鞋柜深度与换鞋凳高度参考', source: 'houzz.com', year: 2021, tags: ['装修', '家居'] },
            { title: '3500K 与 4000K 色温在不同墙面乳胶漆颜色下的实拍对比', source: 'xiaohongshu.com', year: 2023, tags: ['装修', '灯光'] },
            { title: '实木家具木材对比：白橡木、樱桃木与黑胡桃的氧化变色周期', source: 'smzdm.com', year: 2022, tags: ['家具', '装修'] },
            { title: '宜家 PAX 衣柜内部组合尺寸表（60cm 与 100cm 柜体配件兼容）', source: 'ikea.cn', year: 2023, tags: ['家居', '收纳'] },
            { title: '卫生间干湿分离玻璃隔断水垢清洁成分对比（柠檬酸 vs 白醋）', source: 'zhihu.com', year: 2022, tags: ['清洁', '家居'] },
            { title: '租房党免打孔窗帘杆承重测试：几种墙面材质的真实效果', source: 'xiaohongshu.com', year: 2023, tags: ['租房', '家居'] },
            { title: '阳台绿植南向光照时长记录：琴叶榕与龟背竹摆放位置调整', source: 'douban.com', year: 2022, tags: ['植物', '家居'] }
          ]
        },
        {
          note: '这组是社保、医疗与法律常识等实用信息。',
          items: [
            { title: '国家医保服务平台异地就医备案线上办理流程截图', source: 'nhsa.gov.cn', year: 2023, tags: ['社保', '实用', '生活'] },
            { title: '个人所得税专项附加扣除标准对照表（2023 年调整后版本）', source: 'chinatax.gov.cn', year: 2023, tags: ['税务', '实用', '生活'] },
            { title: '居民医保与职工医保门诊报销起付线区别说明', source: 'gov.cn', year: 2023, tags: ['社保', '实用'] },
            { title: '劳动合同解除经济补偿金（N、N+1、2N）适用情形对照表', source: 'mohrss.gov.cn', year: 2022, tags: ['法律', '职场', '实用'] },
            { title: '家庭常备药箱清单：常见非处方药有效成分与重复用药提醒', source: 'fda.gov', year: 2023, tags: ['健康', '实用'] },
            { title: '机动车驾驶证期满换证体检网点查询与线上办理步骤', source: '122.gov.cn', year: 2023, tags: ['证件', '实用'] },
            { title: '上海居住证积分办理材料清单及社保基数要求说明', source: 'sh.gov.cn', year: 2023, tags: ['户籍', '实用'] },
            { title: '住房租赁合同备案流程与租客权益保护要点', source: 'gov.cn', year: 2022, tags: ['租房', '法律', '实用'] }
          ]
        },
        {
          note: '这组是数码产品与家电选购对比资料。',
          items: [
            { title: '27 英寸 4K 显示器面板对比：IPS Black 与普通 IPS 黑场表现实测', source: 'rtings.com', year: 2023, tags: ['数码', '显示器'] },
            { title: '人体工学椅腰托支撑位置调整指南（避免腰椎过度前凸）', source: 'bilibili.com', year: 2022, tags: ['数码', '办公', '健康'] },
            { title: '机械键盘轴体压力克数曲线图：线性轴与段落轴对比', source: 'zhihu.com', year: 2022, tags: ['数码', '外设'] },
            { title: '扫地机器人避障方案对比：结构光与视觉识别在宠物家庭的表现', source: 'smzdm.com', year: 2023, tags: ['家电', '数码'] },
            { title: '降噪耳机地铁通勤实测：Bose、索尼与 AirPods Pro 耳压感对比', source: 'zhihu.com', year: 2023, tags: ['数码', '耳机'] },
            { title: '空气净化器滤芯更换周期计算：根据 PM2.5 浓度估算成本', source: 'iqair.com', year: 2022, tags: ['家电', '健康'] },
            { title: '固态移动硬盘接口协议辨别：USB 3.2 Gen 2 与雷电 4 速度实测', source: 'chiphell.com', year: 2024, tags: ['数码', '存储'] },
            { title: '电纸书屏幕尺寸选择：6 寸通勤阅读与 10.3 寸 PDF 批注体验对比', source: 'douban.com', year: 2023, tags: ['数码', '阅读'] }
          ]
        },
        {
          note: '这组是周末休闲、展览与城市散步记录。',
          items: [
            { title: '上海梧桐区六公里散步路线：五原路到复兴中路的树荫路段标注', source: 'map.baidu.com', year: 2023, tags: ['散步', '城市'] },
            { title: '北京周末看展地图：798 艺术区非商业画廊开放时间表', source: 'arthub.cn', year: 2023, tags: ['展览', '周末'] },
            { title: '成都独立书店清单：旧书店与学术书店营业时段记录', source: 'douban.com', year: 2022, tags: ['书店', '城市'] },
            { title: '广州早茶老店点心单参考（叉烧包、虾饺、红米肠分量说明）', source: 'dianping.com', year: 2023, tags: ['美食', '城市'] },
            { title: '夜观星空入门：北半球秋冬认星图谱与星座辨认顺序', source: 'skyandtelescope.org', year: 2022, tags: ['天文', '兴趣'] },
            { title: '桌游《展翅翱翔》新手规则速查与鸟类卡牌计分示例', source: 'boardgamegeek.com', year: 2023, tags: ['桌游', '周末'] },
            { title: '城市骑行路线：浦东滨江绿道骑行道入口与共享单车禁入段说明', source: 'shanghai.gov.cn', year: 2023, tags: ['骑行', '周末'] },
            { title: '黑胶唱片入门设备搭配避坑：唱放与有源音箱连接方式图解', source: 'zhihu.com', year: 2022, tags: ['音乐', '数码', '兴趣'] }
          ]
        }
      ]
    }
  ];

  const DEMO_BOOKMARK_HTML = `<!DOCTYPE NETSCAPE-Bookmark-file-1>
<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">
<TITLE>Bookmarks</TITLE>
<H1>Bookmarks</H1>
<DL><p>
  <DT><H3 PERSONAL_TOOLBAR_FOLDER="true">书签栏</H3>
  <DL><p>
    <DT><H3>学习资料</H3>
    <DL><p>
      <DT><A HREF="https://www.bilibili.com/video/BV1java001" ADD_DATE="1625097600">尚硅谷 Java 零基础入门全套教程（2021 版）</A>
      <DT><A HREF="https://www.bilibili.com/video/BV1ai002" ADD_DATE="1704067200">零基础学 AI 大模型，从入门到实战完整版</A>
      <DT><A HREF="https://www.runoob.com/java/java-tutorial.html" ADD_DATE="1609459200">Java 教程 | 菜鸟教程</A>
      <DT><A HREF="https://www.runoob.com/python3/python3-tutorial.html" ADD_DATE="1609459200">Python3 教程 | 菜鸟教程</A>
      <DT><A HREF="https://react.dev/learn" ADD_DATE="1688169600">React 官方中文文档 – 快速上手</A>
      <DT><A HREF="https://vuejs.org/guide/introduction.html" ADD_DATE="1653955200">Vue.js 官方文档 - 简介</A>
    </DL><p>
    <DT><H3>效率工具</H3>
    <DL><p>
      <DT><A HREF="https://notion.so" ADD_DATE="1604035200">Notion – 笔记与协作</A>
      <DT><A HREF="https://www.notion.so/templates" ADD_DATE="1619827200">Notion 模板大全（全网最全整理）</A>
      <DT><A HREF="https://excalidraw.com" ADD_DATE="1614556800">Excalidraw - 手绘风白板</A>
      <DT><A HREF="https://flomoapp.com" ADD_DATE="1640995200">flomo · 浮墨笔记</A>
    </DL><p>
  </DL><p>
  <DT><H3>后端开发</H3>
  <DL><p>
    <DT><A HREF="https://spring.io/projects/spring-boot" ADD_DATE="1593561600">Spring Boot 官方文档</A>
    <DT><A HREF="https://spring.io/projects/spring-cloud" ADD_DATE="1612137600">Spring Cloud 微服务文档</A>
    <DT><A HREF="https://docs.oracle.com/en/java/javase/17/docs/api/" ADD_DATE="1622505600">Java 17 API 文档</A>
    <DT><A HREF="https://dev.mysql.com/doc/" ADD_DATE="1606752000">MySQL 8.0 Reference Manual</A>
    <DT><A HREF="https://redis.io/docs/" ADD_DATE="1627776000">Redis 官方文档</A>
    <DT><A HREF="https://www.cnblogs.com/doudouxia/p/mybatis.html" ADD_DATE="1614556800">MyBatis 源码深度解析（万字）</A>
  </DL><p>
  <DT><H3>AI开发</H3>
  <DL><p>
    <DT><A HREF="https://platform.openai.com/docs" ADD_DATE="1680307200">OpenAI API 官方文档</A>
    <DT><A HREF="https://www.bilibili.com/video/BV1rag003" ADD_DATE="1709251200">RAG 实战：从零搭建企业知识库问答系统</A>
    <DT><A HREF="https://github.com/langchain-ai/langchain" ADD_DATE="1682899200">GitHub - langchain-ai/langchain</A>
    <DT><A HREF="https://huggingface.co/models" ADD_DATE="1688169600">Models - Hugging Face</A>
    <DT><A HREF="https://ollama.com/library" ADD_DATE="1704067200">Ollama 模型库</A>
  </DL><p>
  <DT><H3>娱乐网站</H3>
  <DL><p>
    <DT><A HREF="https://www.bilibili.com" ADD_DATE="1567296000">哔哩哔哩 (゜-゜)つロ 干杯~-bilibili</A>
    <DT><A HREF="https://www.douyin.com" ADD_DATE="1598918400">抖音-记录美好生活</A>
    <DT><A HREF="https://www.douban.com" ADD_DATE="1577836800">豆瓣</A>
  </DL><p>
</DL><p>`;
