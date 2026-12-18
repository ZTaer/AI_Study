import { describe, expect, it } from 'vitest'
import { filterPosition, getPositionOptions } from '../src/services/positions'

const groups = getPositionOptions()
const items = groups.flatMap((group) => group.options)

describe('岗位目录', () => {
  it('按互联网与 AI 公司分组，提交值与显示名称一致且不重复', () => {
    expect(groups.map((g) => g.label)).toEqual(['互联网岗位', 'AI 公司岗位'])
    expect(groups[0].options.map((o) => o.value)).toContain('前端开发工程师')
    expect(groups[1].options.map((o) => o.value)).toContain('AI 应用开发工程师')
    expect(new Set(items.map((o) => o.value)).size).toBe(items.length)
    for (const item of items) {
      expect(item.value).toBe(item.label)
      expect(item.value.trim().length).toBeGreaterThan(0)
      expect(item.value.length).toBeLessThanOrEqual(80)
    }
  })

  it('保留非内置的旧岗位，并且不会把它带入新建面试', () => {
    const legacy = '前端开发工程师（React / TypeScript）'
    const [previous, ...otherGroups] = getPositionOptions(legacy)
    expect(previous.label).toBe('原岗位')
    expect(previous.options).toEqual([{ label: legacy, value: legacy, keywords: '' }])
    expect(filterPosition('React', previous.options[0])).toBe(true)
    expect(otherGroups).toEqual(groups)
    expect(getPositionOptions()).toEqual(groups)
  })

  it('空白值和已有的标准岗位不产生原岗位分组', () => {
    expect(getPositionOptions('   ')).toEqual(groups)
    expect(getPositionOptions(' AI 应用开发工程师 ')).toEqual(groups)
  })
})

describe('求职意向搜索', () => {
  it.each([
    ['前端', '前端开发工程师'],
    [' Front-End ', '前端开发工程师'],
    ['ＡＩ应用', 'AI 应用开发工程师'],
    ['AI开发', 'AI 应用开发工程师'],
    ['大模型工程师', '大模型算法工程师'],
    ['全栈', '全栈开发工程师'],
    ['LLM', '大模型算法工程师'],
    ['agent', '智能体开发工程师'],
    ['ＡＩ ＰＭ', 'AI 产品经理'],
    ['知识库', 'RAG 开发工程师'],
    ['natural language', '自然语言处理工程师'],
    ['CV', '计算机视觉工程师'],
    ['UIUX', 'UI/UX 设计师'],
  ])('输入 %s 能匹配 %s', (text, expected) => {
    expect(items.filter((o) => filterPosition(text, o)).map((o) => o.label)).toContain(expected)
  })

  it('短缩写不会错误匹配其他岗位的技术名词后缀', () => {
    expect(items.filter((o) => filterPosition('Go', o)).map((o) => o.label)).toEqual(['Go 开发工程师'])
  })

  it('只过滤具体岗位，搜索命中组名时也不直接返回整组', () => {
    expect(groups.some((g) => filterPosition('岗位', g))).toBe(false)
    expect(filterPosition('AI', groups[1])).toBe(false)
    expect(filterPosition('AI')).toBe(false)
    expect(items.some((o) => filterPosition('不存在的岗位', o))).toBe(false)
    expect(items.every((o) => filterPosition('  ', o))).toBe(true)
  })
})
