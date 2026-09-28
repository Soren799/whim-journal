/**
 * 一个极小的「查一次、可重查」的 hook。
 *
 * `loader` 每次渲染都会换新（闭包），所以用 ref 存最新的那份，
 * 真正触发重查的只有 `deps` —— 用法和 useQuery 的依赖数组一致：
 *
 *   const { data, error, loading, reload } = useAsync(() => fetchNotes(), [])
 *
 * 两个刻意的设计：
 *   · `loaderRef` 只在 effect 里读，不在渲染期读，避免并发渲染下拿到半新半旧的值；
 *   · `loading` 只在**还没有数据**时为 true。所以页面里 reload() 重新拉数据时
 *     不会整页闪回加载态，只有第一次进来才有骨架。
 */
import { useCallback, useEffect, useRef, useState } from 'react'

export interface AsyncState<T> {
  data: T | null
  error: string | null
  loading: boolean
  reload: () => void
}

export function useAsync<T>(loader: () => Promise<T>, deps: readonly unknown[]): AsyncState<T> {
  const loaderRef = useRef(loader)
  loaderRef.current = loader

  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(true)
  const [version, setVersion] = useState(0)

  useEffect(() => {
    let alive = true
    setPending(true)

    loaderRef
      .current()
      .then(value => {
        if (!alive) return
        setData(value)
        setError(null)
        setPending(false)
      })
      .catch(err => {
        if (!alive) return
        setError(err instanceof Error ? err.message : '加载失败，请稍后再试')
        setPending(false)
      })

    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, version])

  const reload = useCallback(() => setVersion(v => v + 1), [])

  return { data, error, loading: pending && data === null, reload }
}
