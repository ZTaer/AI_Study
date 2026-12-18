import { useState } from 'react'
import { App, Button, Input } from 'antd'
import {
  ArrowRightOutlined,
  LeftOutlined,
  QuestionCircleOutlined,
  RedoOutlined,
  SendOutlined,
  StepForwardOutlined,
} from '@ant-design/icons'
import type { Action, Interview } from '../types'
import { cache, draftKey } from '../services/local'

type Props = { session: Interview; busy: boolean; send: (action: Action, content?: string) => void }

export default function AnswerEditor({ session: s, busy, send }: Props) {
  const { modal, message } = App.useApp()
  const key = draftKey(s.id, s.current_question)
  const [text, setText] = useState(() => cache.load(key))
  const pieces = s.draft ?? []
  const original = s.original
  const length = pieces.join('\n').length + (text && pieces.length ? 1 : 0) + text.length
  const disabled = busy || !!s.confirm
  function edit(v: string) {
    setText(v)
    cache.save(key, v)
    cache.save(key + ':request', '')
  }
  function respond(submit = false) {
    const value = text.trim() ? text : ''
    if (disabled || (!value && (!submit || !pieces.length))) return
    if (length > 6000) {
      message.warning('本题最多可提交 6000 字，请精简后再试。')
      return
    }
    send(submit ? 'submit' : 'answer', value)
  }
  function rewrite() {
    modal.confirm({
      title: '重新回答本题？',
      content: '将清空这道题的草稿和编辑框，之前正式提交的答案仍然保留。',
      okText: '重新回答',
      cancelText: '取消',
      onOk: () => send('rewrite'),
    })
  }

  return (
    <div className="composer">
      {original && (
        <div className="original">
          <details>
            <summary>正在改答第 {s.current_question} 题 · 查看原记录</summary>
            <p>{original.status === 'skipped' ? '原记录为跳过' : original.answer}</p>
          </details>
          {original.answer && !pieces.length && (
            <Button size="small" type="link" disabled={disabled} onClick={() => send('reuse')}>
              补充原答
            </Button>
          )}
          <Button size="small" type="link" disabled={disabled} onClick={() => send('keep')}>
            取消改答
          </Button>
        </div>
      )}
      {!!pieces.length && (
        <details className="draft">
          <summary>
            已暂存 {pieces.length} 段 · {pieces.join('\n').length} 字<span>查看草稿</span>
          </summary>
          <p>{pieces.join('\n')}</p>
        </details>
      )}

      <div className="quick-actions">
        <Button
          type="text"
          size="small"
          disabled={disabled || s.current_question === 1}
          icon={<LeftOutlined />}
          onClick={() => send('previous')}
        >
          上一题
        </Button>
        <Button
          type="text"
          size="small"
          disabled={disabled}
          icon={<QuestionCircleOutlined />}
          onClick={() => send('clarify')}
        >
          解释题意
        </Button>
        <Button
          type="text"
          size="small"
          disabled={disabled || (!pieces.length && !text)}
          icon={<RedoOutlined />}
          onClick={rewrite}
        >
          重新回答
        </Button>
        <Button
          type="text"
          size="small"
          disabled={disabled}
          icon={<StepForwardOutlined />}
          onClick={() => send('skip')}
        >
          跳过
        </Button>
      </div>
      <div className="editor">
        <Input.TextArea
          value={text}
          variant="borderless"
          maxLength={6000}
          aria-label="你的回答"
          disabled={disabled}
          autoSize={{ minRows: 2, maxRows: 5 }}
          placeholder={
            pieces.length
              ? '继续补充回答，或直接提交已保存的草稿…'
              : '建议一次答完整，也可以分段发送，答完请点「提交本题」…'
          }
          onChange={(e) => edit(e.target.value)}
          onPressEnter={(e) => {
            // 中文输入法选词时的回车只确认候选词。Shift + Enter 留给换行。
            if (e.shiftKey || e.nativeEvent.isComposing || e.keyCode === 229) return
            e.preventDefault()
            respond()
          }}
        />
        <div className="editor-bar">
          <small className={length > 6000 ? 'too-long' : ''}>
            {length > 5500 ? `${length} / 6000` : 'Enter 发送 · Shift + Enter 换行'}
          </small>
          <Button icon={<SendOutlined />} disabled={disabled || !text.trim()} onClick={() => respond()}>
            {pieces.length ? '发送补充' : '发送'}
          </Button>
          <Button
            type="primary"
            disabled={disabled || (!pieces.length && !text.trim())}
            onClick={() => respond(true)}
          >
            提交本题
            <ArrowRightOutlined />
          </Button>
        </div>
      </div>
    </div>
  )
}
