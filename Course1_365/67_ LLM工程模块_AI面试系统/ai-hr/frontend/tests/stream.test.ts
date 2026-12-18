import { describe, expect, it } from 'vitest'
import { readEvents } from '../src/services/stream'

// 把网络层拆得比 UTF-8 字符还短，验证多字节汉字、跨包和同一包多事件的处理。
function body(text: string, size: number) {
  const bytes = new TextEncoder().encode(text)
  return new ReadableStream<Uint8Array>({
    start(controller) {
      for (let i = 0; i < bytes.length; i += size) controller.enqueue(bytes.slice(i, i + size))
      controller.close()
    },
  })
}

describe('SSE 增量解析', () => {
  it.each([1, 3, 9, 10000])('支持每包 %i 字节和心跳', async (size) => {
    const content =
      ': ping\r\n\r\nevent: delta\r\ndata: {"content":"请问"}\r\n\r\n' +
      'event: delta\ndata: {"content":"什么是 React？"}\n\nevent: state\ndata: {"version":2}\n\nevent: done\ndata: {"success":true}\n\n'
    let text = ''
    const names: string[] = []
    await readEvents(body(content, size), (e) => {
      if (e.type === 'delta') text += e.data.content
      names.push(e.type)
    })
    expect(text).toBe('请问什么是 React？')
    expect(names).toEqual(['delta', 'delta', 'state', 'done'])
  })
  it('连接提前关闭时不把半条答复当成提交成功', async () => {
    await expect(readEvents(body('event: delta\ndata: {"content":"好"}\n\n', 5), () => {})).rejects.toThrow(
      /连接已中断/,
    )
  })
  it('只收到 done 缺少正式状态时重新同步', async () => {
    await expect(readEvents(body('event: done\ndata: {"success":true}\n\n', 5), () => {})).rejects.toThrow(
      /连接已中断/,
    )
  })
  it('后端报告错误时结束本轮', async () => {
    await expect(
      readEvents(body('event: error\ndata: {"message":"请重试"}\n\n', 7), () => {}),
    ).rejects.toThrow('请重试')
  })
})
