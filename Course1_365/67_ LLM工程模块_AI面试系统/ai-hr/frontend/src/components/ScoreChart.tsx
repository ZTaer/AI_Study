import { Radar } from '@ant-design/charts'
import type { AxisValue } from '../services/score'

export default function ScoreChart({ data }: { data: AxisValue[] }) {
  return (
    <div className="radar-wrap" role="img" aria-label={data.map((d) => d.label).join('，')}>
      {/* 四个维度按顺时针排列。将文字与画布分开布局，避免左右两侧的中文随极坐标旋转。 */}
      {data.map((item, i) => (
        <div className={`radar-label position-${i}`} key={item.title}>
          {item.title}
          <strong>{item.percent}%</strong>
        </div>
      ))}
      <div className="radar-canvas">
        <Radar
          data={data}
          xField="label"
          yField="percent"
          height={192}
          coordinateType="polar"
          animate={false}
          autoFit={true}
          padding={6}
          margin={0}
          inset={0}
          scale={{ y: { domain: [0, 100], tickCount: 5, nice: false } }}
          axis={{
            // 保留极坐标布局需要的刻度，横排中文由外层 DOM 负责。
            x: {
              labelFontSize: 2,
              labelOpacity: 0,
              line: false,
              grid: true,
              gridStroke: '#b4bcde',
              gridStrokeOpacity: 0.75,
              tick: false,
            },
            y: {
              label: false,
              grid: true,
              gridStroke: '#b4bcde',
              gridStrokeOpacity: 0.8,
              gridLineDash: [3, 2],
              line: false,
              tick: false,
            },
          }}
          style={{ stroke: '#594aea', lineWidth: 2.5 }}
          area={{ style: { fill: '#7666ff', fillOpacity: 0.22 } }}
          point={{ size: 4, style: { fill: '#594aea', stroke: '#fff', lineWidth: 1.5 } }}
          tooltip={false}
        />
      </div>
    </div>
  )
}
