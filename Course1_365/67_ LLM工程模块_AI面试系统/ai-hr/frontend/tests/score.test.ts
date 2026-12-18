import { expect, it } from 'vitest'
import { axisValues } from '../src/services/score'

const full = { score_details: { accuracy: 4, completeness: 3, depth: 2, expression: 1 } }
const skipped = { score_details: { accuracy: 0, completeness: 0, depth: 0, expression: 0 } }

it('不同的分项满分映射到相同的百分制，跳过保留在分母里', () => {
  expect(axisValues([full, full, full, full, skipped]).map((d) => d.percent)).toEqual([80, 80, 80, 80])
})

it('根据每个维度独立计算百分比，统一四舍五入', () => {
  expect(
    axisValues([{ score_details: { accuracy: 3, completeness: 2, depth: 1, expression: 0 } }]).map(
      (d) => d.percent,
    ),
  ).toEqual([75, 67, 50, 0])
})

it('零分和空数据不能产生非数值结果', () => {
  expect(axisValues([]).map((d) => d.percent)).toEqual([0, 0, 0, 0])
  expect(axisValues([skipped]).map((d) => d.percent)).toEqual([0, 0, 0, 0])
})
