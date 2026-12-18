import { describe, expect, it } from 'vitest'
import { getPositionOptions } from '../src/services/positions'
import { getExample } from '../src/services/positionExamples'

describe('岗位示例', () => {
  it('下拉列表的每个预设岗位都提供匹配的技能和项目经历', () => {
    // 直接从正式目录取标题，后续新增或重命名岗位时，遗漏示例会立即触发测试失败。
    const positions = getPositionOptions().flatMap((group) => group.options.map((option) => option.value))
    expect(positions.length).toBeGreaterThan(0)
    for (const position of positions) {
      const example = getExample(position)
      expect(example?.job_intention, position).toBe(position)
      if (!example) throw new Error(position)
      expect(example.skills.length).toBeGreaterThanOrEqual(4)
      expect(example.skills.length).toBeLessThanOrEqual(6)
      expect(new Set(example.skills).size).toBe(example.skills.length)
      expect(example.project_experience.length).toBeGreaterThan(0)
      for (const text of [...example.skills, ...example.project_experience]) {
        expect(text.trim()).not.toBe('')
      }
    }
  })

  it('AI 应用开发示例包含知识库问答和离线评测两段经历', () => {
    const example = getExample('AI 应用开发工程师')
    expect(example?.skills).toEqual(['Python', 'LangGraph', 'RAG', '向量检索', 'FastAPI', '模型评估'])
    expect(example?.project_experience).toHaveLength(2)
    expect(example?.project_experience[0]).toContain('知识库问答')
    expect(example?.project_experience[1]).toContain('离线评测')
  })

  it('未列入目录的历史自定义岗位不填入默认示例', () => {
    for (const previous of [
      '前端开发工程师（React / TypeScript）',
      '自定义岗位',
      'toString',
      '__proto__',
      '',
    ]) {
      expect(getExample(previous)).toBeUndefined()
    }
  })

  it('编辑一份表单不会修改其他表单和后续生成的示例', () => {
    const first = getExample('前端开发工程师')!
    const second = getExample('前端开发工程师')!
    expect(first).not.toBe(second)
    expect(first.skills).not.toBe(second.skills)
    expect(first.project_experience).not.toBe(second.project_experience)
    first.skills.pop()
    first.project_experience[0] = '手动编辑的经历'
    expect(second.skills).toContain('组件设计')
    expect(second.project_experience[0]).toContain('电商后台订单列表')
    expect(getExample('前端开发工程师')).toEqual(second)
  })
})
