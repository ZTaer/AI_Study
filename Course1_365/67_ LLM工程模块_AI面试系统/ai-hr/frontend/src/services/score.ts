import type { Review, Score } from '../types'

const axes: [keyof Score, string, number][] = [
  ['accuracy', '正确性', 4],
  ['completeness', '完整性', 3],
  ['depth', '理解深度', 2],
  ['expression', '逻辑表达', 1],
]

export type AxisValue = { title: string; label: string; percent: number }

// 每个分项的上限不同，先换成相对满分的百分比，再绘制同尺度的四轴图。
// 分母包含跳过的题，确保这里与综合成绩使用同一份答卷。
export function axisValues(rows: Pick<Review, 'score_details'>[]): AxisValue[] {
  return axes.map(([key, title, limit]) => {
    const total = rows.reduce((sum, r) => sum + r.score_details[key], 0)
    const percent = rows.length ? Math.round((100 * total) / (rows.length * limit)) : 0
    return { title, label: `${title} ${percent}%`, percent }
  })
}
