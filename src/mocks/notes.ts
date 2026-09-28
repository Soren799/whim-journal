import type { DiaryNote, Mood, Note, TextNote } from '@/types'
import { dateKey } from '@/lib/format'

const minutes = (n: number) => new Date(Date.now() - n * 60_000).toISOString()
const hours = (n: number) => minutes(n * 60)
const days = (n: number) => hours(n * 24)

/** 某天某时刻的 ISO 时间戳 */
const at = (dayOffset: number, hour: number, minute: number) => {
  const d = new Date()
  d.setDate(d.getDate() - dayOffset)
  d.setHours(hour, minute, 0, 0)
  return d.toISOString()
}

const dayOffsetKey = (offset: number) => {
  const d = new Date()
  d.setDate(d.getDate() - offset)
  return dateKey(d)
}

const entry = (
  id: string,
  dayOffset: number,
  hour: number,
  minute: number,
  text: string,
  mood: Mood,
) => ({
  id,
  time: at(dayOffset, hour, minute),
  text,
  mood,
})

/**
 * 第一阶段全部为假数据，不读 IndexedDB、不读 KV、不发请求。
 * 刷新页面即回到初始状态。
 */
export const mockNotes: Note[] = [
  /* ------------------------------ 普通笔记 ------------------------------ */
  {
    kind: 'note',
    id: 'n-meeting-0311',
    title: '周会纪要 · 3 月第 2 周',
    tags: ['工作', '周会'],
    createdAt: days(12),
    updatedAt: minutes(26),
    synced: true,
    content: `本周进展

笔记本体确认了三条路线：纯本地、本地 + 手动同步、云端托管。
AI 的定位想清楚了：不做一个独立聊天工具，而是解读你正在看的那篇笔记。
邀请码流程从两步压到一步，转化路径更短。

下周计划

把 AI 面板做成「点开才出现」，避免默认占用编辑空间。
笔记列表补上标签筛选。
密钥存储方案定稿。

待确认

密钥到底存在哪里？当前方案是只存浏览器，服务端永远看不到。`,
  },
  {
    kind: 'note',
    id: 'n-idea-fragments',
    title: '产品灵感碎片',
    tags: ['灵感', '产品'],
    createdAt: days(9),
    updatedAt: hours(5),
    synced: true,
    content: `「笔记不该只是仓库，应该是可以对话的记忆」

痛点是记了一堆却找不到重点，不是记不下来。

邀请码的好处：门槛即筛选，用户质量自然高。

深色界面里，留白比装饰更贵。

一句想留下的话：把 AI 放在你不确定的地方，把确定的地方留给自己。`,
  },
  {
    kind: 'note',
    id: 'n-reading-design',
    title: '阅读笔记：《设计中的设计》',
    tags: ['阅读', '设计'],
    createdAt: days(20),
    updatedAt: days(2),
    synced: false,
    content: `原研哉讲"空"：不是没有，而是为可能性留位置。

设计不是一种技能，而是捕捉事物本质的感觉能力。
把已知重新变成未知。

代入到我们的界面：

首页别急着塞功能，先把"这是什么地方"讲清楚。
玻璃拟态要克制，透出来的应该是光，不是噪点。`,
  },
  {
    kind: 'note',
    id: 'n-meeting-sync',
    title: '和朋友同步的几条约定',
    tags: ['协作', '约定'],
    createdAt: days(6),
    updatedAt: days(1),
    synced: true,
    content: `不引入大型 UI 库：视觉自己写，保持可控。
密钥只在本机：任何情况下不上传。
数据可带走：随时导出全部笔记。

备注：导出格式优先纯文本，其次是 JSON。`,
  },
  {
    kind: 'note',
    id: 'n-prompt-draft',
    title: 'AI 解读的提示词草稿',
    tags: ['AI', '提示词'],
    createdAt: days(4),
    updatedAt: hours(30),
    synced: false,
    content: `你是一个克制的助理。请只基于下面这篇笔记的内容回答问题。

要求：

先给三句要点，再展开细节。
不要编造笔记里没有的事实。
保留原文里的数字与专有名词。
找不到答案时，直接说"这篇笔记里没有提到"。

为什么要加最后一条：模型最容易犯的错是礼貌地编。宁可它说不知道。`,
  },
  {
    kind: 'note',
    id: 'n-weekend',
    title: '周末读书与散步',
    tags: ['生活'],
    createdAt: days(2),
    updatedAt: minutes(9),
    synced: true,
    content: `沿着河边走了四十分钟，落叶堆在护栏边。

读到一半的书：讲了"注意力是有限资源"。
顺手记了一条：减少切换，比增加工具更有效。
晚上又想了想，这句其实也适用于笔记工具本身。

好的工具应该消失在动作里。`,
  },

  /* -------------------------------- 日记 -------------------------------- */
  {
    kind: 'diary',
    id: 'd-today',
    title: '',
    date: dayOffsetKey(0),
    tags: [],
    createdAt: at(0, 9, 12),
    updatedAt: at(0, 18, 5),
    synced: true,
    entries: [
      entry(
        'e-1',
        0,
        9,
        12,
        '早起把这周的会议纪要整理完了。写下来之后才发现，真正没定的其实只有密钥放哪这一件事。',
        'great',
      ),
      entry(
        'e-2',
        0,
        13,
        40,
        '中午和同事聊到笔记工具，对方的痛点是「记了但找不到重点」。这和我们的判断对上了。',
        'good',
      ),
      entry(
        'e-3',
        0,
        18,
        5,
        '下午效率不高，反复改一个很小的样式。明天试试先写下来再动手。',
        'ok',
      ),
    ],
  },
  {
    kind: 'diary',
    id: 'd-yesterday',
    title: '',
    date: dayOffsetKey(1),
    tags: [],
    createdAt: at(1, 10, 20),
    updatedAt: at(1, 21, 15),
    synced: true,
    entries: [
      entry(
        'e-4',
        1,
        10,
        20,
        '重新想了 AI 的定位。做成通用聊天就没意思了，只解读当前这篇反而更有用。',
        'good',
      ),
      entry('e-5', 1, 21, 15, '晚上散步时想通了一件事：好的工具应该消失在动作里。', 'great'),
    ],
  },
  {
    kind: 'diary',
    id: 'd-before-yesterday',
    title: '',
    date: dayOffsetKey(2),
    tags: [],
    createdAt: at(2, 8, 50),
    updatedAt: at(2, 8, 50),
    synced: false,
    entries: [entry('e-6', 2, 8, 50, '有点累，只记了一句：减少切换比增加工具更有效。', 'low')],
  },
]

export const mockTextNotes: TextNote[] = mockNotes.filter(n => n.kind === 'note')
export const mockDiaries: DiaryNote[] = mockNotes.filter(n => n.kind === 'diary')
