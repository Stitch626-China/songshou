'use strict';
const DAY_MS = 86400000;
  const COLD_DAYS = 30;
  const LS = { bm: 'songshou.bm.v1', boxes: 'songshou.boxes.v1', prefs: 'songshou.prefs.v1' };

  /* ================= 数据：三个「人间真实」卡包 ================= */
  const PACKS = [
    {
      id: 'dev',
      name: '程序员收藏夹',
      desc: '后端、全栈、Java、AI 挤在一个收藏夹里，谁都不肯挪窝。',
      stacks: [
        {
          note: '收藏了导航，就再也没点开过第二次导航。',
          items: [
            { title: '2024 最全 AI 工具导航：收录 1000+ 神器，持续更新（建议收藏）', source: 'ai-bot.cn', year: 2023, tags: ['AI', '工具'] },
            { title: '程序员必备的 50 款 AI 神器，用了就回不去了', source: 'mp.weixin.qq.com', year: 2023, tags: ['AI', '后端', '全栈'] },
            { title: '熬夜整理！国内外主流大模型体验网站汇总（附直达链接）', source: 'zhihu.com', year: 2024, tags: ['AI', '工具'] },
            { title: 'Cursor 平替大全：我测试了 12 款 AI 编程工具，第 3 个最强', source: 'juejin.cn', year: 2024, tags: ['AI', '全栈'] },
            { title: 'AI 绘画 + AI 写作 + AI 编程：一站式工具箱（网页版）', source: 'bilibili.com', year: 2023, tags: ['AI', '工具', '娱乐'] },
            { title: '本地部署大模型保姆级教程：有手就行，零成本！', source: 'csdn.net', year: 2024, tags: ['AI', '后端', '运维'] }
          ]
        },
        {
          note: '每一篇都很硬核，只是收藏的那年你也在这么想。',
          items: [
            { title: '万字长文，彻底讲透 Java 并发编程（建议反复阅读）', source: 'csdn.net', year: 2021, tags: ['Java', '后端'] },
            { title: '手写一个迷你 Spring 框架，彻底理解 IOC 与 AOP', source: 'juejin.cn', year: 2020, tags: ['Java', '后端', '架构'] },
            { title: 'Spring Cloud Alibaba 微服务实战：从入门到上线（完整版）', source: 'bilibili.com', year: 2021, tags: ['Java', '后端', '全栈'] },
            { title: 'JVM 调优实战：一次线上 Full GC 排查全记录', source: 'segmentfault.com', year: 2022, tags: ['Java', '后端', '运维'] },
            { title: 'Netty 为什么这么快？看完这篇我悟了', source: 'cnblogs.com', year: 2021, tags: ['Java', '后端'] }
          ]
        },
        {
          note: '这四类标签缠在一起，像极了他 careers 里的精神内耗。',
          items: [
            { title: '前端已死？不，全栈才是王道：Next.js 全栈开发实战', source: 'juejin.cn', year: 2023, tags: ['全栈', '前端', '后端'] },
            { title: '一个后端程序员的前端自救指南：React 19 快速上手', source: 'juejin.cn', year: 2024, tags: ['全栈', '前端', '后端'] },
            { title: '后端转全栈路线：Vue3 + Spring Boot 项目实战', source: 'bilibili.com', year: 2022, tags: ['全栈', 'Java', '前端', '后端'] },
            { title: 'Tailwind CSS 真的比手写 CSS 香吗？深度体验报告', source: 'zhihu.com', year: 2023, tags: ['全栈', '前端'] },
            { title: 'Docker + K8s 一键部署前后端分离项目（保姆级）', source: 'csdn.net', year: 2022, tags: ['全栈', '后端', '运维'] }
          ]
        },
        {
          note: '它们已经在收藏夹里见证了好几轮技术周期。',
          items: [
            { title: '计算机科学经典书单：这 12 本书值得你读一辈子', source: 'zhihu.com', year: 2019, tags: ['通用', '后端', '全栈'] },
            { title: '2021 年最值得关注的 10 个新技术趋势', source: 'infoq.cn', year: 2021, tags: ['后端', '全栈', '趋势'] },
            { title: '为什么我建议所有程序员都去学 Rust（2022 版）', source: 'zhihu.com', year: 2022, tags: ['全栈', '后端'] },
            { title: '超详细！算法刷题路线与 LeetCode 前 200 题分类题解', source: 'github.com', year: 2020, tags: ['Java', '算法', '后端', '全栈'] },
            { title: '程序员 35 岁危机自救指南：打造个人技术影响力', source: 'mp.weixin.qq.com', year: 2021, tags: ['职场', '后端', '全栈'] }
          ]
        },
        {
          note: 'Spring AI 那张同时属于 4 个分类——允许它不属于任何一个。',
          items: [
            { title: '2025 最新大模型学习路线：从数学基础到手撕 Transformer', source: 'zhihu.com', year: 2024, tags: ['AI', '算法', '学习'] },
            { title: '零基础转行 AI 大模型：三个月上岸计划表', source: 'mp.weixin.qq.com', year: 2024, tags: ['AI', '学习', '职场'] },
            { title: 'LangChain 入门到精通：手把手搭建企业级 RAG 知识库', source: 'bilibili.com', year: 2024, tags: ['AI', '后端', 'Python'] },
            { title: '微调 vs RAG：大模型落地到底该怎么选？万字长文', source: 'mp.weixin.qq.com', year: 2024, tags: ['AI', '后端', '架构'] },
            { title: 'Spring AI 正式版发布：Java 程序员也能优雅玩转大模型', source: 'juejin.cn', year: 2024, tags: ['AI', 'Java', '后端', '全栈'] },
            { title: 'DeepSeek 本地部署与 API 调用全指南（附完整代码）', source: 'csdn.net', year: 2024, tags: ['AI', '后端', '工具'] }
          ]
        }
      ]
    },
    {
      id: 'study',
      name: '迟早会学',
      desc: '每一个收藏它的深夜，你都真诚地相信自己明天会开始。',
      stacks: [
        {
          note: '英语学没学会另说，学习方法论已经精通了。',
          items: [
            { title: '看完这 100 集 TED，你的英语听力直接开挂', source: 'bilibili.com', year: 2022, tags: ['英语', '学习'] },
            { title: '英语渣逆袭：30 天搞定 8000 词汇词根词缀记忆法', source: 'zhihu.com', year: 2021, tags: ['英语', '学习'] },
            { title: '最全日语五十音入门，一个月流利说日语', source: 'bilibili.com', year: 2020, tags: ['日语', '学习', '娱乐'] },
            { title: '影子跟读法实测：坚持 21 天口语会发生什么', source: 'xiaohongshu.com', year: 2023, tags: ['英语', '口语', '学习'] },
            { title: '外刊精读合集：经济学人 2023 全年合订本（附音频）', source: 'mp.weixin.qq.com', year: 2023, tags: ['英语', '学习'] }
          ]
        },
        {
          note: '看完思维模型，本身就是最让人快乐的一件正事。',
          items: [
            { title: '《纳瓦尔宝典》精华笔记：如何不靠运气致富', source: 'mp.weixin.qq.com', year: 2022, tags: ['认知', '财富', '阅读'] },
            { title: '查理·芒格 100 个思维模型（图解珍藏版）', source: 'zhihu.com', year: 2021, tags: ['认知', '思维', '学习'] },
            { title: '底层逻辑：看清这个世界的底牌（万字拆解）', source: 'mp.weixin.qq.com', year: 2021, tags: ['认知', '商业'] },
            { title: '普通人财富自由的第一步：12 本理财经典解读', source: 'bilibili.com', year: 2020, tags: ['理财', '财富'] },
            { title: '费曼学习法：如何高效学会任何一门技能', source: 'zhihu.com', year: 2020, tags: ['学习', '方法'] }
          ]
        },
        {
          note: '副业的第一步是收藏副业教程，第二步是收藏剪辑课。',
          items: [
            { title: '下班后做自媒体：0 粉丝起步全流程拆解', source: 'mp.weixin.qq.com', year: 2023, tags: ['副业', '自媒体'] },
            { title: '剪映保姆级教程：从小白到接单剪辑师（全集）', source: 'bilibili.com', year: 2022, tags: ['剪辑', '副业', '技能'] },
            { title: '小红书爆款标题公式 50 个，直接套就行', source: 'xiaohongshu.com', year: 2023, tags: ['自媒体', '副业'] },
            { title: '口播博主设备清单：500 元预算拍出高级感', source: 'bilibili.com', year: 2023, tags: ['自媒体', '数码'] },
            { title: 'Obsidian 个人知识库搭建：打造你的第二大脑', source: 'zhihu.com', year: 2023, tags: ['效率', '工具', '学习'] }
          ]
        },
        {
          note: '兴趣爱好最理想的形态，就是躺在收藏夹里。',
          items: [
            { title: '吉他零基础入门 30 天，每天 20 分钟弹唱《晴天》', source: 'bilibili.com', year: 2021, tags: ['音乐', '兴趣', '学习'] },
            { title: '人像摄影构图与调色：LR 预设分享及思路解析', source: 'bilibili.com', year: 2022, tags: ['摄影', '兴趣'] },
            { title: '零基础插画入门：iPad 画画从线条开始（Procreate）', source: 'bilibili.com', year: 2022, tags: ['画画', '兴趣'] },
            { title: '钢琴即兴伴奏万能公式，看懂就能弹 100 首歌', source: 'bilibili.com', year: 2021, tags: ['音乐', '兴趣'] },
            { title: 'Python 自动化办公：3 小时学会批量处理 Excel', source: 'csdn.net', year: 2022, tags: ['Python', '学习', '效率'] }
          ]
        },
        {
          note: '学校的课没修完，网上的名校公开课还在排队。',
          items: [
            { title: '【全集】清华大学计算机公开课（附课件与代码）', source: 'bilibili.com', year: 2020, tags: ['课程', '计算机', '学习'] },
            { title: 'MIT 线性代数完整版（中文字幕，1080P）', source: 'bilibili.com', year: 2019, tags: ['数学', '课程', '学习'] },
            { title: '心理学入门：哈佛《幸福课》全 23 集笔记整理', source: 'zhihu.com', year: 2021, tags: ['心理学', '课程'] },
            { title: '中国大学 MOOC 国家级精品课合集（持续更新）', source: 'icourse163.org', year: 2020, tags: ['课程', '学习'] },
            { title: '数据分析实战训练营全套课件（Python+SQL）', source: 'pan.baidu.com', year: 2022, tags: ['Python', '数据', '课程'] },
            { title: '北大经济学原理：曼昆教材配套精讲视频', source: 'bilibili.com', year: 2021, tags: ['经济', '课程', '学习'] }
          ]
        }
      ]
    },
    {
      id: 'life',
      name: '生活迟早清单',
      desc: '收藏了等于去过了，存下来等于练过了。',
      stacks: [
        {
          note: '每次刷到都像练了一遍，心率确实快了。',
          items: [
            { title: '帕梅拉 10 分钟全身燃脂，新手友好无跳跃', source: 'bilibili.com', year: 2022, tags: ['健身', '减脂'] },
            { title: '每天 8 分钟练出马甲线（跟练版）', source: 'bilibili.com', year: 2021, tags: ['健身', '减脂'] },
            { title: '宿舍党无器械练背：4 个动作改善圆肩驼背', source: 'bilibili.com', year: 2022, tags: ['健身', '体态'] },
            { title: '打工人必存！办公室肩颈拉伸操', source: 'xiaohongshu.com', year: 2023, tags: ['健康', '健身', '职场'] },
            { title: '徒手深蹲标准姿势详解：90% 的人都做错了', source: 'zhihu.com', year: 2021, tags: ['健身'] },
            { title: '减脂餐公式：一周不重样低卡便当（附热量表）', source: 'xiaohongshu.com', year: 2023, tags: ['减脂', '美食', '生活'] }
          ]
        },
        {
          note: '攻略做得越细，人离出发就越远了一点（不是）。',
          items: [
            { title: '新疆伊犁 8 天 7 晚保姆级自驾攻略（夏天封神）', source: 'xiaohongshu.com', year: 2023, tags: ['旅行', '新疆'] },
            { title: '云南小众路线：避开人群的大理丽江隐藏玩法', source: 'zhihu.com', year: 2022, tags: ['旅行', '云南'] },
            { title: '日本关西 7 天自由行：京都大阪交通美食全记录', source: 'mafengwo.cn', year: 2019, tags: ['旅行', '出境'] },
            { title: '川西小环线旅游攻略｜雪山、草原与日照金山', source: 'xiaohongshu.com', year: 2023, tags: ['旅行'] },
            { title: '人均 1500 穷游东南亚海岛攻略（学生党友好）', source: 'mafengwo.cn', year: 2019, tags: ['旅行', '出境', '省钱'] }
          ]
        },
        {
          note: '虽然现在还租房，但装修不能输。',
          items: [
            { title: '血泪教训！装修水电改造最容易踩的 18 个坑', source: 'zhihu.com', year: 2021, tags: ['装修', '避坑'] },
            { title: '全屋定制避坑指南：板材、五金、计价方式一次讲透', source: 'xiaohongshu.com', year: 2022, tags: ['装修', '家居'] },
            { title: '奶油风装修配色公式，抄作业不翻车', source: 'xiaohongshu.com', year: 2023, tags: ['装修', '审美'] },
            { title: '小户型收纳神设计：把每一平米利用到极致', source: 'zhihu.com', year: 2020, tags: ['家居', '收纳', '装修'] },
            { title: '甲醛检测与治理：通风半年到底能不能住？', source: 'zhihu.com', year: 2021, tags: ['装修', '健康'] }
          ]
        },
        {
          note: '这一类通常舍不得删，要留就留点真会做的。',
          items: [
            { title: '空气炸锅 100 道食谱合集，有手就会系列', source: 'xiaohongshu.com', year: 2022, tags: ['美食', '菜谱'] },
            { title: '山姆必买清单最新版（无限回购红榜）', source: 'xiaohongshu.com', year: 2024, tags: ['美食', '购物'] },
            { title: '潮汕牛肉火锅家庭版：汤底与沙茶酱秘方', source: 'bilibili.com', year: 2021, tags: ['美食', '菜谱'] },
            { title: '减脂期也能吃的伪蛋糕：无油无糖燕麦布朗尼', source: 'xiaohongshu.com', year: 2023, tags: ['美食', '减脂', '烘焙'] },
            { title: '周末早午餐灵感：15 分钟搞定高颜值早餐', source: 'xiaohongshu.com', year: 2023, tags: ['美食', '生活'] }
          ]
        },
        {
          note: '这一摞是真正的安全感，留不留你说了算。',
          items: [
            { title: '医保报销全流程详解，异地就医也能用', source: 'zhihu.com', year: 2023, tags: ['生活', '实用'] },
            { title: '劳动仲裁全流程攻略：保护自己的合法权益', source: 'zhihu.com', year: 2022, tags: ['职场', '法律', '实用'] },
            { title: '个税专项附加扣除填报指南（省下一笔钱）', source: 'mp.weixin.qq.com', year: 2023, tags: ['生活', '实用', '省钱'] },
            { title: '护照签证办理材料清单及避坑注意事项', source: 'zhihu.com', year: 2023, tags: ['旅行', '实用'] },
            { title: '租房合同审查要点：这 8 条不看准后悔', source: 'zhihu.com', year: 2022, tags: ['生活', '租房', '实用'] }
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
