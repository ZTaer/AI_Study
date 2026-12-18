import { useMemo, useState } from 'react'
import { Select, type SelectProps } from 'antd'
import { filterPosition, getPositionOptions } from '../services/positions'

// 保留 Form.Item 传递的 id、value、onChange 和无障碍属性。
// 仅在重新练习旧面试时，才会为当时的自定义岗位补出一个选项。
type Props = SelectProps<string> & { previous?: string }

export default function PositionSelect({ previous, value, ...props }: Props) {
  const groups = useMemo(() => getPositionOptions(previous), [previous])
  const [category, setCategory] = useState('')
  const shortcuts = useMemo(() => getPositionOptions().map((group) => group.label), [])
  const selected = groups.find((group) => group.label === category)

  return (
    <Select<string>
      {...props}
      value={value || undefined}
      allowClear
      showSearch={{ filterOption: filterPosition }}
      placeholder="请选择或搜索岗位，例如前端开发、AI 应用开发"
      options={selected ? selected.options : groups}
      notFoundContent="没有匹配的岗位，试试其他关键词"
      virtual={false}
      listHeight={272}
      classNames={{ popup: { root: 'position-popup' } }}
      onOpenChange={(open) => {
        if (!open) setCategory('')
      }}
      popupRender={(menu) => (
        <>
          {/* 两组岗位较多，在弹层顶部就能切换到 AI 岗位。鼠标点击时保留搜索框焦点。 */}
          <div
            className="position-filters"
            role="group"
            aria-label="岗位分类"
            onMouseDown={(event) => event.preventDefault()}
          >
            {['', ...shortcuts].map((label) => (
              <button
                key={label}
                type="button"
                aria-pressed={category === label}
                onClick={() => setCategory(label)}
              >
                {label || '全部'}
              </button>
            ))}
          </div>
          {menu}
        </>
      )}
    />
  )
}
