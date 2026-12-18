import { App, Button, Form, Input, Select } from 'antd'
import {
  ArrowRightOutlined,
  DeleteOutlined,
  FileTextOutlined,
  PlusOutlined,
  SafetyOutlined,
  UserOutlined,
} from '@ant-design/icons'
import { useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { api, explainError } from '../services/request'
import { sessionLink } from '../services/local'
import PositionSelect from '../components/PositionSelect'
import { getExample } from '../services/positionExamples'
import type { Profile as Info } from '../types'

const separators = [',', '，', '、', '；', ';']
const mixTags = (values: string[], query: string) =>
  Array.from(new Set([...values, ...query.split(/[,，、；;]/)].map((s) => s.trim()).filter(Boolean)))

export default function Profile() {
  const navigate = useNavigate()
  const location = useLocation()
  const { message, modal } = App.useApp()
  const [form] = Form.useForm<Info>()
  const [busy, setBusy] = useState(false)
  const [query, setQuery] = useState('')
  const current = useRef<{ key: string; fingerprint: string } | null>(null)
  const saving = useRef(false)
  const showingExample = useRef(false)
  const initial: Info = location.state?.profile ?? {
    job_intention: '',
    skills: [],
    project_experience: [''],
  }
  const position = Form.useWatch('job_intention', form)
  const example = getExample(position || '前端开发工程师')

  // 预设岗位均有相应的示例。重新练习时保留历史资料，不自动覆盖用户填写的内容。
  function fillExample() {
    if (!example) return
    const apply = () => {
      setQuery('')
      form.setFieldsValue(example)
      showingExample.current = true
    }
    const data = form.getFieldsValue()
    const hasEdits = data.skills?.length || query.trim() || data.project_experience?.some((p) => p?.trim())
    if (!showingExample.current && hasEdits) {
      modal.confirm({
        title: '填入岗位示例？',
        content: `将用「${example.job_intention}」示例替换当前表单里的技能和项目经历。`,
        okText: '填入示例',
        cancelText: '保留现有内容',
        onOk: apply,
      })
    } else apply()
  }

  function handleChanges(changed: Partial<Info>) {
    // 只有刚填入且未经编辑的示例跟随岗位切换。用户动过任一资料字段后不再联动。
    if ('skills' in changed || 'project_experience' in changed) showingExample.current = false
    if (showingExample.current && changed.job_intention) {
      const next = getExample(changed.job_intention)
      if (next) form.setFieldsValue(next)
      else if (changed.job_intention === initial.job_intention) {
        // 旧版自由输入的岗位可能不在预设列表，切回它时恢复原始资料。
        form.setFieldsValue(initial)
        showingExample.current = false
      }
    }
  }

  // 标签输入后直接点提交也要保留最后一个未按回车的技能。
  function commitTag() {
    if (!query.trim()) return
    showingExample.current = false
    form.setFieldValue('skills', mixTags(form.getFieldValue('skills') ?? [], query))
    setQuery('')
  }
  async function submit(values: Info) {
    if (saving.current) return
    const data = {
      job_intention: values.job_intention.trim(),
      skills: mixTags(values.skills, query),
      project_experience: values.project_experience.map((s) => s.trim()),
    }
    if (!data.skills.length || data.skills.length > 25 || data.skills.some((t) => t.length > 60)) {
      form.setFields([{ name: 'skills', errors: ['请输入 1～25 项技能，每项最多 60 字。'] }])
      return
    }
    // 同一份资料如果请求超时，可重用幂等键获取已经创建的面试。
    const fingerprint = JSON.stringify(data)
    if (current.current?.fingerprint !== fingerprint)
      current.current = { key: crypto.randomUUID(), fingerprint }
    saving.current = true
    setBusy(true)
    try {
      const result = await api.create(data, current.current.key)
      navigate(sessionLink(result.id), { replace: true })
    } catch (e) {
      message.error(explainError(e))
    } finally {
      saving.current = false
      setBusy(false)
    }
  }
  return (
    <>
      <div className="page-title">
        <div>
          <h1>新建模拟面试</h1>
          <p>选择目标岗位，填写技能和项目经历，面试官会据此准备问题。</p>
        </div>
      </div>
      <div className="profile-grid">
        <section className="panel form-panel">
          <div className="section-title">
            <h2>
              <UserOutlined /> 求职资料
            </h2>
            {example && (
              <Button type="link" icon={<FileTextOutlined />} disabled={busy} onClick={fillExample}>
                {position ? '填入示例' : '填入前端示例'}
              </Button>
            )}
          </div>
          <Form<Info>
            form={form}
            layout="vertical"
            disabled={busy}
            initialValues={initial}
            onValuesChange={handleChanges}
            onFinish={submit}
            scrollToFirstError={{ behavior: 'smooth', block: 'center' }}
            requiredMark={false}
          >
            <Form.Item
              label="求职意向"
              name="job_intention"
              rules={[{ required: true, whitespace: true, message: '请选择求职意向' }]}
            >
              <PositionSelect previous={initial.job_intention} />
            </Form.Item>
            <Form.Item
              label="擅长技能"
              name="skills"
              rules={[
                {
                  validator: (_, value) =>
                    mixTags(value ?? [], query).length
                      ? Promise.resolve()
                      : Promise.reject(new Error('请至少输入一项技能')),
                },
              ]}
            >
              <Select
                mode="tags"
                tokenSeparators={separators}
                placeholder="输入技能后按回车，或使用逗号分隔"
                open={false}
                showSearch={{ searchValue: query, onSearch: setQuery }}
                onBlur={commitTag}
                suffix={null}
              />
            </Form.Item>
            <Form.List name="project_experience">
              {(fields, { add, remove }) => (
                <>
                  <div className="project-label">
                    项目经验<span>可填写练习项目或课程作业</span>
                  </div>
                  {fields.map((field, i) => (
                    <div className="project-line" key={field.key}>
                      <Form.Item
                        name={field.name}
                        rules={[{ required: true, whitespace: true, message: '请描述项目经历或练习内容' }]}
                      >
                        <Input.TextArea
                          aria-label={`项目经验 ${i + 1}`}
                          rows={4}
                          maxLength={1800}
                          showCount
                          placeholder="介绍项目背景、你的职责，以及解决过的具体问题。"
                        />
                      </Form.Item>
                      {fields.length > 1 && (
                        <Button
                          aria-label={`移除项目 ${i + 1}`}
                          icon={<DeleteOutlined />}
                          type="text"
                          danger
                          onClick={() => remove(field.name)}
                        />
                      )}
                    </div>
                  ))}
                  {fields.length < 8 && (
                    <Button icon={<PlusOutlined />} type="dashed" block onClick={() => add('')}>
                      添加项目经历
                    </Button>
                  )}
                </>
              )}
            </Form.List>
            <div className="form-cta">
              <Button type="primary" size="large" htmlType="submit" loading={busy} onClick={commitTag}>
                {busy ? '正在创建面试' : '生成题目，开始面试'} <ArrowRightOutlined />
              </Button>
            </div>
          </Form>
        </section>
        <aside className="profile-aside">
          <section className="panel plan">
            <h2>本场面试安排</h2>
            <ol>
              {[
                ['专业技能', '岗位知识与核心方法', '2 题'],
                ['项目经验', '项目实践与方案取舍', '2 题'],
                ['场景应用', '面对实际问题的解决思路', '1 题'],
              ].map(([title, sub, n], i) => (
                <li key={title}>
                  <b>0{i + 1}</b>
                  <div>
                    <strong>{title}</strong>
                    <small>{sub}</small>
                  </div>
                  <span>{n}</span>
                </li>
              ))}
            </ol>
            <div className="aside-foot">共 5 题 · 可中途保存，随时继续</div>
          </section>
          <div className="privacy">
            <SafetyOutlined />
            <p>记录保存在本机。资料和回答将发送给 AI 模型，请先隐去个人敏感信息和公司机密。</p>
          </div>
        </aside>
      </div>
    </>
  )
}
